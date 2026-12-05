import { z } from 'zod';
import { id,text,optionalText,money,date,one,rows,list,paging,found,fail,duplicateItems } from './shared.mjs';

export function pharmacyRoutes(api,db,allow) {
  const inventory=allow('PHARMACIST','ADMIN');
  api.get('/medicines',allow('PATIENT','DOCTOR','PHARMACIST','ADMIN'),async(req,res)=>{
    const filter=z.enum(['all','low','expired','inactive']).default('all').parse(req.query.filter);
    const staff=['PHARMACIST','ADMIN'].includes(req.user.role);
    res.json(await list(db,req,`SELECT m.*,expiry_date::text AS expiry_date,expiry_date<current_date AS expired
      FROM medicines m WHERE ($1 OR is_active) AND concat_ws(' ',name,category) ILIKE $2
      AND ($3='all' OR ($3='low' AND is_active AND stock<10) OR ($3='expired' AND expiry_date<current_date)
      OR ($3='inactive' AND NOT is_active)) ORDER BY name,id`,[staff,paging(req).q,filter]));
  });
  const medicine=z.object({name:text,category:text,description:optionalText,price:money,
    stock:z.coerce.number().int().min(0).max(10000000),originalStock:z.coerce.number().int().min(0).optional(),expiry_date:date,is_active:z.boolean().default(true)});
  const save=async(req,res)=>{
    const m=medicine.parse(req.body);
    const values=[m.name,m.category,m.description,m.price,m.stock,m.expiry_date,m.is_active];
    const item=req.params.id
      ? await one(db,`UPDATE medicines SET name=$1,category=$2,description=$3,price=$4,stock=CASE WHEN $9::int=$5 THEN stock ELSE $5 END,expiry_date=$6,is_active=$7
          WHERE id=$8 AND ($9::int IS NULL OR $9=$5 OR stock=$9) RETURNING id`,[...values,id.parse(req.params.id),m.originalStock??null])
      : await one(db,`INSERT INTO medicines(name,category,description,price,stock,expiry_date,is_active)
          VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id`,values);
    if (!item) {
      found(await one(db,'SELECT id FROM medicines WHERE id=$1',[id.parse(req.params.id)]));
      fail(409,'Stock changed while you were editing. Reopen the medicine and try again.');
    }
    res.status(req.params.id?200:201).json(item);
  };
  api.post('/medicines',inventory,save);
  api.patch('/medicines/:id',inventory,save);
  api.delete('/medicines/:id',inventory,async(req,res)=>{
    found(await one(db,'UPDATE medicines SET is_active=false WHERE id=$1 RETURNING id',[id.parse(req.params.id)]));
    res.json({message:'Medicine archived'});
  });
  api.get('/orders',allow('PATIENT','PHARMACIST','ADMIN'),async(req,res)=>{
    const status=z.enum(['all','PENDING','DELIVERED','CANCELLED']).default('all').parse(req.query.status);
    res.json(await list(db,req,`SELECT o.*,u.name AS patient,
      (SELECT json_agg(json_build_object('medicine',m.name,'quantity',i.quantity,'price',i.price) ORDER BY m.name)
        FROM order_items i JOIN medicines m ON m.id=i.medicine_id WHERE i.order_id=o.id) AS items
      FROM orders o JOIN patients p ON p.id=o.patient_id JOIN users u ON u.id=p.user_id
      WHERE ($1::integer IS NULL OR o.patient_id=$1) AND concat_ws(' ',u.name,o.id,o.status) ILIKE $2
      AND ($3='all' OR o.status::text=$3) ORDER BY o.created_at DESC,o.id DESC`,
      [req.user.patient_id,paging(req).q,status]));
  });
  api.post('/orders',allow('PATIENT'),async(req,res)=>{
    const body=z.object({prescriptionId:id.optional(),items:z.array(z.object({medicineId:id,quantity:id.max(1000)}))
      .min(1).max(40).refine(duplicateItems,'Use each medicine once')}).parse(req.body);
    const order=await db.transaction(async tx=>{
      if (body.prescriptionId) found(await one(tx,'SELECT id FROM prescriptions WHERE id=$1 AND patient_id=$2',
        [body.prescriptionId,req.user.patient_id]),'Prescription not found');
      let totalCents=0;
      const items=[];
      for (const item of body.items.sort((a,b)=>a.medicineId-b.medicineId)) {
        const m=found(await one(tx,`SELECT name,price,stock,expiry_date<current_date AS expired FROM medicines
          WHERE id=$1 AND is_active FOR UPDATE`,[item.medicineId]),'Medicine is unavailable');
        if (m.expired) fail(400,`${m.name} has expired`);
        if (item.quantity>m.stock) fail(400,`Only ${m.stock} left in stock for ${m.name}`);
        await tx.query('UPDATE medicines SET stock=stock-$1 WHERE id=$2',[item.quantity,item.medicineId]);
        totalCents+=Math.round(Number(m.price)*100)*item.quantity;
        items.push({...item,price:m.price});
      }
      const order=await one(tx,`INSERT INTO orders(patient_id,prescription_id,total_amount)
        VALUES ($1,$2,$3) RETURNING id,total_amount,status`,[req.user.patient_id,body.prescriptionId??null,(totalCents/100).toFixed(2)]);
      for (const item of items) await tx.query('INSERT INTO order_items(order_id,medicine_id,quantity,price) VALUES ($1,$2,$3,$4)',
        [order.id,item.medicineId,item.quantity,item.price]);
      return order;
    });
    res.status(201).json(order);
  });
  api.patch('/orders/:id/status',inventory,async(req,res)=>{
    const status=z.enum(['DELIVERED','CANCELLED']).parse(req.body?.status);
    const orderId=id.parse(req.params.id);
    const order=await db.transaction(async tx=>{
      const record=found(await one(tx,'SELECT status FROM orders WHERE id=$1 FOR UPDATE',[orderId]));
      if (record.status!=='PENDING') fail(400,'Only pending orders can change status');
      if (status==='CANCELLED') {
        const items=await rows(tx,'SELECT medicine_id,quantity FROM order_items WHERE order_id=$1 ORDER BY medicine_id',[orderId]);
        for (const item of items) await tx.query('UPDATE medicines SET stock=stock+$1 WHERE id=$2',[item.quantity,item.medicine_id]);
      }
      return one(tx,'UPDATE orders SET status=$1 WHERE id=$2 RETURNING id,status',[status,orderId]);
    });
    res.json(order);
  });
}

