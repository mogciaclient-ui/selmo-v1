-- Run against the disposable fixture database; every verification write is rolled back.
begin;
set local role service_role;
do $$ declare
 org uuid:=gen_random_uuid(); dept uuid:=gen_random_uuid(); sales_dept uuid:=gen_random_uuid();
 owner uuid:=gen_random_uuid(); other_owner uuid:=gen_random_uuid(); sales_owner uuid:=gen_random_uuid();
 actor uuid:=gen_random_uuid(); other_actor uuid:=gen_random_uuid(); developer uuid:=gen_random_uuid(); sales_actor uuid:=gen_random_uuid();
 customer uuid; activity uuid; saved uuid; revision integer;
begin
 insert into organizations(id,name) values(org,'AXCEL fixture');
 insert into departments(id,organization_id,name,workspace) values(dept,org,'AXCEL','axcel'),(sales_dept,org,'営業','sales');
 insert into employees(id,organization_id,primary_department_id,name,workspace,status) values(owner,org,dept,'担当','axcel','active'),(other_owner,org,dept,'別担当','axcel','active'),(sales_owner,org,sales_dept,'営業','sales','active');
 insert into app_users(id,firebase_uid,organization_id,employee_id,role,workspace,status) values(actor,'test-axcel-owner',org,owner,'department_admin_sales_rep','axcel','active'),(other_actor,'test-axcel-other',org,other_owner,'sales_rep','axcel','active'),(developer,'glyYq4V5XeS1mNkAFCbfGnu3YeP2',org,sales_owner,'organization_admin','sales','active'),(sales_actor,'test-sales',org,sales_owner,'sales_rep','sales','active');
 insert into app_user_departments(app_user_id,department_id,is_primary,workspace) values(actor,dept,true,'axcel'),(other_actor,dept,true,'axcel');
 customer:=save_axcel_customer(org,developer,null,0,owner,'契約先','{"c2":"契約中"}','{"c20":"Lプラン","c24":100}');
 if not exists(select 1 from axcel_contracts where customer_id=customer and details->>'c20'='Lプラン') then raise exception 'TEST FAILED financial transaction'; end if;
 activity:=save_axcel_action(org,actor,null,0,customer,'2026-12-18T10:00:00+09','{"a3":"訪問済み","a25":"活動"}');
 saved:=save_axcel_action(org,actor,activity,1,customer,'2026-12-19T10:00:00+09','{"a3":"訪問済み","a25":"更新"}');
 if not exists(select 1 from axcel_actions where id=saved and version=2 and fields->>'a25'='更新') then raise exception 'TEST FAILED update'; end if;
 begin
  perform save_axcel_action(org,actor,activity,1,customer,now(),'{}');raise exception 'TEST FAILED stale version accepted';
 exception when raise_exception then if sqlerrm not like '%別の画面%' then raise; end if;end;
 begin
  perform save_axcel_action(org,other_actor,activity,2,customer,now(),'{}');raise exception 'TEST FAILED other employee update accepted';
 exception when raise_exception then if sqlerrm not like '%権限%' then raise; end if;end;
 begin
  perform save_axcel_action(org,sales_actor,null,0,customer,now(),'{}');raise exception 'TEST FAILED sales actor accepted';
 exception when no_data_found then null;end;
 begin
  perform save_axcel_customer(org,other_actor,null,0,other_owner,'不正更新','{}','{"c24":999}');raise exception 'TEST FAILED unauthorized finance accepted';
 exception when raise_exception then if sqlerrm not like '%金額を変更する権限%' then raise; end if;end;
 select version into revision from axcel_customers where id=customer;if revision<>1 then raise exception 'TEST FAILED customer transaction rollback'; end if;
 saved:=save_axcel_customer(org,actor,customer,1,owner,'管理者更新','{}','{"c24":200}');
 if not exists(select 1 from axcel_contracts where customer_id=saved and details->>'c24'='200') then raise exception 'TEST FAILED manager finance'; end if;
 begin
  perform save_axcel_action(org,actor,null,0,customer,now(),'{"a14":["DX","ESG"],"a15":"実施"}');raise exception 'TEST FAILED multiple diagnosis accepted';
 exception when raise_exception then if sqlerrm not like '%1つだけ%' then raise; end if;end;
 begin
  perform save_axcel_customer(org,sales_actor,customer,2,owner,'未許可Sales','{}','{}');raise exception 'TEST FAILED unassigned sales customer update';
 exception when raise_exception then if sqlerrm not like '%アクセス権限%' then raise; end if;end;
 insert into axcel_settings(organization_id,manager_user_ids) values(org,array[sales_actor]);
 saved:=save_axcel_customer(org,sales_actor,customer,2,owner,'AXCEL専用管理者','{}','{"c24":300}');
 perform save_axcel_holiday(org,actor,'2026-12-01','社内旅行');
 perform save_axcel_holiday(org,sales_actor,'2026-12-02','夏季休暇');
 perform save_axcel_holiday(org,actor,'2026-12-01','変更名');
 if not exists(select 1 from axcel_settings where organization_id=org and special_holidays->>'2026-12-01'='変更名' and special_holidays->>'2026-12-02'='夏季休暇') then raise exception 'TEST FAILED holiday merge'; end if;
 perform save_axcel_holiday(org,actor,'2026-12-01','',true);
 if exists(select 1 from axcel_settings where organization_id=org and special_holidays ? '2026-12-01') then raise exception 'TEST FAILED holiday removal'; end if;
 begin
  perform save_axcel_holiday(org,other_actor,'2026-12-03','不正');raise exception 'TEST FAILED member holiday edit';
 exception when raise_exception then if sqlerrm not like '%管理者%' then raise; end if;end;
 if not exists(select 1 from app_users where id=sales_actor and role='sales_rep' and workspace='sales') then raise exception 'TEST FAILED Sales role changed'; end if;
 if not exists(select 1 from axcel_contracts where customer_id=saved and details->>'c24'='300') then raise exception 'TEST FAILED assigned manager finance'; end if;
 begin
  insert into axcel_customers(organization_id,department_id,employee_id,name) values(org,dept,sales_owner,'不正な関連');raise exception 'TEST FAILED cross-workspace relationship accepted';
 exception when raise_exception then if sqlerrm not like 'Cross-workspace%' then raise; end if;end;
 saved:=save_axcel_action(org,actor,activity,2,customer,now(),'{}',true);
 if not exists(select 1 from axcel_actions where id=saved and deleted_at is not null) then raise exception 'TEST FAILED soft delete'; end if;
 if has_table_privilege('authenticated','public.axcel_contracts','select') or has_function_privilege('anon','public.save_axcel_action(uuid,uuid,uuid,integer,uuid,timestamptz,jsonb,boolean)','execute') then raise exception 'TEST FAILED exposed financial table or RPC'; end if;
end $$;
rollback;
