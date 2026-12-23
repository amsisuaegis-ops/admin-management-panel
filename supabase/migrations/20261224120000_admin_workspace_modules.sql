-- Flexible operational records for pricing, orders, projects, modules and banners.
-- Proposed schema only; production is not modified by this migration file.
create table public.admin_workspace_records (
  id uuid primary key default gen_random_uuid(),
  module_key text not null check (module_key in ('pricing','orders','projects','modules','banners')),
  title text not null check (char_length(btrim(title)) between 2 and 180),
  description text check (description is null or char_length(description) <= 3000),
  payload jsonb not null default '{}'::jsonb check (jsonb_typeof(payload) = 'object'),
  status text not null,
  sort_order integer not null default 0 check (sort_order >= 0),
  starts_at timestamptz,
  ends_at timestamptz,
  created_by uuid not null references auth.users(id) on delete restrict,
  student_id uuid references public.students(id) on delete set null,
  pricing_record_id uuid references public.admin_workspace_records(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint admin_workspace_records_status_by_module check (
    (module_key='pricing' and status in ('draft','active','archived')) or
    (module_key='orders' and status in ('pending','processing','completed','cancelled')) or
    (module_key='projects' and status in ('planning','active','on_hold','completed','archived')) or
    (module_key='modules' and status in ('active','inactive')) or
    (module_key='banners' and status in ('draft','scheduled','published','paused','archived'))
  ),
  constraint admin_workspace_records_payload_by_module check (
    (module_key <> 'pricing' or case
      when jsonb_typeof(payload->'amount_toman')='number'
        and (payload->>'amount_toman') ~ '^[0-9]+$'
      then (payload->>'amount_toman')::numeric <= 999999999999
      else false
    end) and
    (module_key <> 'orders' or (
      nullif(btrim(payload->>'order_code'),'') is not null and
      nullif(btrim(payload->>'customer_name'),'') is not null and
      case
        when jsonb_typeof(payload->'amount_toman')='number'
          and (payload->>'amount_toman') ~ '^[0-9]+$'
        then (payload->>'amount_toman')::numeric <= 999999999999
        else false
      end
    )) and
    (module_key <> 'modules' or coalesce(payload->>'module_key','') ~ '^[a-z][a-z0-9_]{1,63}$') and
    (module_key <> 'banners' or payload->>'position' is null or payload->>'position' in ('home_top','home_middle','student_portal'))
  ),
  constraint admin_workspace_records_order_links check (module_key = 'orders' or (student_id is null and pricing_record_id is null)),
  constraint admin_workspace_records_date_range check (
    starts_at is null or ends_at is null or ends_at > starts_at
  )
);

create index admin_workspace_records_module_status_idx
  on public.admin_workspace_records(module_key,status,sort_order,created_at desc);
create unique index admin_workspace_records_order_code_uidx
  on public.admin_workspace_records ((payload->>'order_code'))
  where module_key='orders';
create unique index admin_workspace_records_module_key_uidx
  on public.admin_workspace_records ((payload->>'module_key'))
  where module_key='modules';
create index admin_workspace_records_created_by_idx
  on public.admin_workspace_records(created_by);
create index admin_workspace_records_payload_gin_idx
  on public.admin_workspace_records using gin(payload);

create trigger admin_workspace_records_set_updated_at
before update on public.admin_workspace_records
for each row execute function private.set_updated_at();

create or replace function private.validate_admin_workspace_record_links()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.module_key='orders' then
    if new.student_id is not null and not exists (
      select 1 from public.students s
      where s.id=new.student_id and s.status='active'
    ) then
      raise exception 'Order student must reference an active student';
    end if;
    if new.pricing_record_id is not null and not exists (
      select 1 from public.admin_workspace_records p
      where p.id=new.pricing_record_id and p.module_key='pricing' and p.status='active'
    ) then
      raise exception 'Order pricing must reference an active pricing record';
    end if;
  end if;
  return new;
end;
$$;
revoke all on function private.validate_admin_workspace_record_links() from public, anon, authenticated;

create trigger admin_workspace_records_validate_links
before insert or update of module_key,student_id,pricing_record_id
on public.admin_workspace_records
for each row execute function private.validate_admin_workspace_record_links();



alter table public.admin_workspace_records enable row level security;

insert into public.app_permissions(permission_key,module,description) values
  ('pricing.read','pricing','مشاهده تعرفه‌ها'),
  ('pricing.create','pricing','ایجاد تعرفه'),
  ('pricing.update','pricing','ویرایش یا بایگانی تعرفه'),
  ('pricing.delete','pricing','حذف تعرفه'),
  ('modules.create','modules','ایجاد ماژول'),
  ('modules.update','modules','ویرایش و فعال‌سازی ماژول‌ها'),
  ('modules.delete','modules','حذف ماژول'),
  ('orders.read','orders','مشاهده سفارش‌ها'),
  ('orders.create','orders','ایجاد سفارش'),
  ('orders.update','orders','ویرایش سفارش'),
  ('orders.delete','orders','حذف سفارش'),
  ('projects.read','projects','مشاهده پروژه‌ها'),
  ('projects.create','projects','ایجاد پروژه'),
  ('projects.update','projects','ویرایش پروژه'),
  ('projects.delete','projects','حذف پروژه'),
  ('modules.read','modules','مشاهده ماژول‌ها'),
  ('banners.read','banners','مشاهده بنرها'),
  ('banners.create','banners','ایجاد بنر'),
  ('banners.update','banners','ویرایش و انتشار بنر'),
  ('banners.delete','banners','حذف بنر')
on conflict(permission_key) do nothing;

insert into public.app_role_permissions(role_id,permission_id)
select r.id,p.id
from public.app_roles r
cross join public.app_permissions p
where r.code in ('super_admin','admin')
  and p.permission_key in (
    'pricing.read','pricing.create','pricing.update','pricing.delete',
    'orders.read','orders.create','orders.update','orders.delete',
    'projects.read','projects.create','projects.update','projects.delete',
    'modules.read','modules.create','modules.update','modules.delete',
    'banners.read','banners.create','banners.update','banners.delete'
  )
on conflict do nothing;

insert into public.app_role_permissions(role_id,permission_id)
select r.id,p.id
from public.app_roles r
join public.app_permissions p
  on p.permission_key in ('pricing.read','orders.read','projects.read','projects.create','projects.update','banners.read','modules.read')
where r.code='manager'
on conflict do nothing;

create policy admin_workspace_records_read_by_module
on public.admin_workspace_records for select to authenticated
using (
  case module_key
    when 'pricing' then (select private.has_permission('pricing.read'))
    when 'orders' then (select private.has_permission('orders.read'))
    when 'projects' then (select private.has_permission('projects.read'))
    when 'modules' then (select private.has_permission('modules.read'))
    when 'banners' then (select private.has_permission('banners.read'))
    else false
  end
);

create policy admin_workspace_records_insert_by_module
on public.admin_workspace_records for insert to authenticated
with check (
  created_by=(select auth.uid())
  and case module_key
    when 'pricing' then (select private.has_permission('pricing.create'))
    when 'orders' then (select private.has_permission('orders.create'))
    when 'projects' then (select private.has_permission('projects.create'))
    when 'modules' then (select private.has_permission('modules.create'))
    when 'banners' then (select private.has_permission('banners.create'))
    else false
  end
);

create policy admin_workspace_records_update_by_module
on public.admin_workspace_records for update to authenticated
using (
  case module_key
    when 'pricing' then (select private.has_permission('pricing.update'))
    when 'orders' then (select private.has_permission('orders.update'))
    when 'projects' then (select private.has_permission('projects.update'))
    when 'modules' then (select private.has_permission('modules.update'))
    when 'banners' then (select private.has_permission('banners.update'))
    else false
  end
)
with check (
  case module_key
    when 'pricing' then (select private.has_permission('pricing.update'))
    when 'orders' then (select private.has_permission('orders.update'))
    when 'projects' then (select private.has_permission('projects.update'))
    when 'modules' then (select private.has_permission('modules.update'))
    when 'banners' then (select private.has_permission('banners.update'))
    else false
  end
);

create policy admin_workspace_records_delete_by_module
on public.admin_workspace_records for delete to authenticated
using (
  case module_key
    when 'pricing' then (select private.has_permission('pricing.delete'))
    when 'orders' then false
    when 'projects' then (select private.has_permission('projects.delete'))
    when 'modules' then (select private.has_permission('modules.delete'))
    when 'banners' then (select private.has_permission('banners.delete'))
    else false
  end
);

revoke all on public.admin_workspace_records from anon,authenticated;
grant select on public.admin_workspace_records to authenticated;
grant insert(module_key,title,description,payload,status,sort_order,starts_at,ends_at,created_by,student_id,pricing_record_id)
  on public.admin_workspace_records to authenticated;
grant update(title,description,payload,status,sort_order,starts_at,ends_at,student_id,pricing_record_id)
  on public.admin_workspace_records to authenticated;
grant delete on public.admin_workspace_records to authenticated;

create trigger audit_admin_workspace_records_changes
after insert or update or delete on public.admin_workspace_records
for each row execute function private.audit_row_change();

comment on table public.admin_workspace_records is
  'Permission-gated operational records for pricing, orders, projects, module catalog and promotional banners. Module-specific values are validated by server actions and stored in payload.';

create or replace function public.is_workspace_module_enabled(p_module_key text)
returns boolean language sql stable security definer set search_path = ''
as $$
 select auth.uid() is not null and p_module_key ~ '^[a-z][a-z0-9_]{1,63}$'
 and private.has_permission(p_module_key || '.read')
 and not exists(select 1 from public.admin_workspace_records r where r.module_key='modules' and r.status='inactive' and r.payload->>'module_key'=p_module_key);
$$;
revoke all on function public.is_workspace_module_enabled(text) from public, anon;
grant execute on function public.is_workspace_module_enabled(text) to authenticated;

create or replace function public.get_published_workspace_banners(p_position text default null)
returns table(id uuid,title text,description text,image_url text,alt_text text,target_url text,position text,cta_label text)
language sql stable security definer set search_path = ''
as $$
 select r.id,r.title,r.description,
 case when r.payload->>'image_url' ~* '^https?://' then r.payload->>'image_url' else null end,
 r.payload->>'alt_text',
 case when r.payload->>'target_url' ~* '^https?://' then r.payload->>'target_url' else null end,
 r.payload->>'position',r.payload->>'cta_label'
 from public.admin_workspace_records r
 where auth.uid() is not null and r.module_key='banners' and r.status='published'
 and not exists(select 1 from public.admin_workspace_records m where m.module_key='modules' and m.status='inactive' and m.payload->>'module_key'='banners')
 and (p_position is null or r.payload->>'position'=p_position)
 and (r.starts_at is null or r.starts_at<=now()) and (r.ends_at is null or r.ends_at>=now())
 order by r.sort_order asc,r.created_at desc limit 20;
$$;
revoke all on function public.get_published_workspace_banners(text) from public, anon;
grant execute on function public.get_published_workspace_banners(text) to authenticated;
) and
    (module_key <> 'banners' or payload->>'position' is null or payload->>'position' in ('home_top','home_middle','student_portal'))
  ),
  constraint admin_workspace_records_order_links check (module_key = 'orders' or (student_id is null and pricing_record_id is null)),
  constraint admin_workspace_records_date_range check (
    starts_at is null or ends_at is null or ends_at > starts_at
  )
);

create index admin_workspace_records_module_status_idx
  on public.admin_workspace_records(module_key,status,sort_order,created_at desc);
create unique index admin_workspace_records_order_code_uidx
  on public.admin_workspace_records ((payload->>'order_code'))
  where module_key='orders';
create index admin_workspace_records_created_by_idx
  on public.admin_workspace_records(created_by);
create index admin_workspace_records_payload_gin_idx
  on public.admin_workspace_records using gin(payload);

create trigger admin_workspace_records_set_updated_at
before update on public.admin_workspace_records
for each row execute function private.set_updated_at();

alter table public.admin_workspace_records enable row level security;

insert into public.app_permissions(permission_key,module,description) values
  ('pricing.read','pricing','مشاهده تعرفه‌ها'),
  ('pricing.create','pricing','ایجاد تعرفه'),
  ('pricing.update','pricing','ویرایش یا بایگانی تعرفه'),
  ('pricing.delete','pricing','حذف تعرفه'),
  ('modules.create','modules','ایجاد ماژول'),
  ('modules.update','modules','ویرایش و فعال‌سازی ماژول‌ها'),
  ('modules.delete','modules','حذف ماژول'),
  ('orders.read','orders','مشاهده سفارش‌ها'),
  ('orders.create','orders','ایجاد سفارش'),
  ('orders.update','orders','ویرایش سفارش'),
  ('orders.delete','orders','حذف سفارش'),
  ('projects.read','projects','مشاهده پروژه‌ها'),
  ('projects.create','projects','ایجاد پروژه'),
  ('projects.update','projects','ویرایش پروژه'),
  ('projects.delete','projects','حذف پروژه'),
  ('modules.read','modules','مشاهده ماژول‌ها'),
  ('banners.read','banners','مشاهده بنرها'),
  ('banners.create','banners','ایجاد بنر'),
  ('banners.update','banners','ویرایش و انتشار بنر'),
  ('banners.delete','banners','حذف بنر')
on conflict(permission_key) do nothing;

insert into public.app_role_permissions(role_id,permission_id)
select r.id,p.id
from public.app_roles r
cross join public.app_permissions p
where r.code in ('super_admin','admin')
  and p.permission_key in (
    'pricing.read','pricing.create','pricing.update','pricing.delete',
    'orders.read','orders.create','orders.update','orders.delete',
    'projects.read','projects.create','projects.update','projects.delete',
    'modules.read','modules.create','modules.update','modules.delete',
    'banners.read','banners.create','banners.update','banners.delete'
  )
on conflict do nothing;

insert into public.app_role_permissions(role_id,permission_id)
select r.id,p.id
from public.app_roles r
join public.app_permissions p
  on p.permission_key in ('pricing.read','orders.read','projects.read','projects.create','projects.update','banners.read','modules.read')
where r.code='manager'
on conflict do nothing;

create policy admin_workspace_records_read_by_module
on public.admin_workspace_records for select to authenticated
using (
  case module_key
    when 'pricing' then (select private.has_permission('pricing.read'))
    when 'orders' then (select private.has_permission('orders.read'))
    when 'projects' then (select private.has_permission('projects.read'))
    when 'modules' then (select private.has_permission('modules.read'))
    when 'banners' then (select private.has_permission('banners.read'))
    else false
  end
);

create policy admin_workspace_records_insert_by_module
on public.admin_workspace_records for insert to authenticated
with check (
  created_by=(select auth.uid())
  and case module_key
    when 'pricing' then (select private.has_permission('pricing.create'))
    when 'orders' then (select private.has_permission('orders.create'))
    when 'projects' then (select private.has_permission('projects.create'))
    when 'modules' then (select private.has_permission('modules.create'))
    when 'banners' then (select private.has_permission('banners.create'))
    else false
  end
);

create policy admin_workspace_records_update_by_module
on public.admin_workspace_records for update to authenticated
using (
  case module_key
    when 'pricing' then (select private.has_permission('pricing.update'))
    when 'orders' then (select private.has_permission('orders.update'))
    when 'projects' then (select private.has_permission('projects.update'))
    when 'modules' then (select private.has_permission('modules.update'))
    when 'banners' then (select private.has_permission('banners.update'))
    else false
  end
)
with check (
  case module_key
    when 'pricing' then (select private.has_permission('pricing.update'))
    when 'orders' then (select private.has_permission('orders.update'))
    when 'projects' then (select private.has_permission('projects.update'))
    when 'modules' then (select private.has_permission('modules.update'))
    when 'banners' then (select private.has_permission('banners.update'))
    else false
  end
);

create policy admin_workspace_records_delete_by_module
on public.admin_workspace_records for delete to authenticated
using (
  case module_key
    when 'pricing' then (select private.has_permission('pricing.delete'))
    when 'orders' then false
    when 'projects' then (select private.has_permission('projects.delete'))
    when 'modules' then (select private.has_permission('modules.delete'))
    when 'banners' then (select private.has_permission('banners.delete'))
    else false
  end
);

revoke all on public.admin_workspace_records from anon,authenticated;
grant select on public.admin_workspace_records to authenticated;
grant insert(module_key,title,description,payload,status,sort_order,starts_at,ends_at,created_by,student_id,pricing_record_id)
  on public.admin_workspace_records to authenticated;
grant update(title,description,payload,status,sort_order,starts_at,ends_at,student_id,pricing_record_id)
  on public.admin_workspace_records to authenticated;
grant delete on public.admin_workspace_records to authenticated;

create trigger audit_admin_workspace_records_changes
after insert or update or delete on public.admin_workspace_records
for each row execute function private.audit_row_change();

comment on table public.admin_workspace_records is
  'Permission-gated operational records for pricing, orders, projects, module catalog and promotional banners. Module-specific values are validated by server actions and stored in payload.';

create or replace function public.is_workspace_module_enabled(p_module_key text)
returns boolean language sql stable security definer set search_path = ''
as $$
 select auth.uid() is not null and p_module_key ~ '^[a-z][a-z0-9_]{1,63}$'
 and private.has_permission(p_module_key || '.read')
 and not exists(select 1 from public.admin_workspace_records r where r.module_key='modules' and r.status='inactive' and r.payload->>'module_key'=p_module_key);
$$;
revoke all on function public.is_workspace_module_enabled(text) from public, anon;
grant execute on function public.is_workspace_module_enabled(text) to authenticated;

create or replace function public.get_published_workspace_banners(p_position text default null)
returns table(id uuid,title text,description text,image_url text,alt_text text,target_url text,position text,cta_label text)
language sql stable security definer set search_path = ''
as $$
 select r.id,r.title,r.description,
 case when r.payload->>'image_url' ~* '^https?://' then r.payload->>'image_url' else null end,
 r.payload->>'alt_text',
 case when r.payload->>'target_url' ~* '^https?://' then r.payload->>'target_url' else null end,
 r.payload->>'position',r.payload->>'cta_label'
 from public.admin_workspace_records r
 where auth.uid() is not null and r.module_key='banners' and r.status='published'
 and not exists(select 1 from public.admin_workspace_records m where m.module_key='modules' and m.status='inactive' and m.payload->>'module_key'='banners')
 and (p_position is null or r.payload->>'position'=p_position)
 and (r.starts_at is null or r.starts_at<=now()) and (r.ends_at is null or r.ends_at>=now())
 order by r.sort_order asc,r.created_at desc limit 20;
$$;
revoke all on function public.get_published_workspace_banners(text) from public, anon;
grant execute on function public.get_published_workspace_banners(text) to authenticated;
