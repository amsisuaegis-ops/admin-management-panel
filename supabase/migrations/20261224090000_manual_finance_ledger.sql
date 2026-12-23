-- Manual cashbook for the admin panel. All amounts are stored as whole tomans.
create table public.finance_transactions (
  id uuid primary key default gen_random_uuid(),
  transaction_type text not null check (transaction_type in ('income', 'expense')),
  title text not null check (char_length(btrim(title)) between 2 and 140),
  category text not null check (char_length(btrim(category)) between 2 and 80),
  amount_toman bigint not null check (amount_toman > 0),
  transaction_date date not null default current_date,
  payment_method text not null default 'other'
    check (payment_method in ('cash', 'card', 'bank_transfer', 'other')),
  reference_number text check (reference_number is null or char_length(reference_number) <= 120),
  description text check (description is null or char_length(description) <= 1000),
  created_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index finance_transactions_date_idx
  on public.finance_transactions (transaction_date desc, created_at desc);
create index finance_transactions_type_date_idx
  on public.finance_transactions (transaction_type, transaction_date desc);

alter table public.finance_transactions enable row level security;

grant select, insert, delete on public.finance_transactions to authenticated;
revoke update on public.finance_transactions from authenticated;
grant update (
  transaction_type,
  title,
  category,
  amount_toman,
  transaction_date,
  payment_method,
  reference_number,
  description
) on public.finance_transactions to authenticated;

create policy finance_transactions_read_authorized
  on public.finance_transactions for select to authenticated
  using ((select private.has_permission('finance.read')));

create policy finance_transactions_create_authorized
  on public.finance_transactions for insert to authenticated
  with check (
    (select private.has_permission('finance.create'))
    and created_by = (select auth.uid())
  );

create policy finance_transactions_update_authorized
  on public.finance_transactions for update to authenticated
  using ((select private.has_permission('finance.update')))
  with check ((select private.has_permission('finance.update')));

create policy finance_transactions_delete_authorized
  on public.finance_transactions for delete to authenticated
  using ((select private.has_permission('finance.delete')));

create trigger finance_transactions_set_updated_at
before update on public.finance_transactions
for each row execute function private.set_updated_at();

create trigger audit_finance_transactions_changes
after insert or update or delete on public.finance_transactions
for each row execute function private.audit_row_change();

insert into public.app_permissions (permission_key, module, description) values
  ('finance.create', 'finance', 'ثبت درآمد و هزینه'),
  ('finance.update', 'finance', 'ویرایش ثبت مالی'),
  ('finance.delete', 'finance', 'حذف ثبت مالی')
on conflict (permission_key) do nothing;

-- Admins can create and correct records; deletion remains super-admin only.
insert into public.app_role_permissions (role_id, permission_id)
select r.id, p.id
from public.app_roles r
join public.app_permissions p on p.permission_key in ('finance.create', 'finance.update')
where r.code = 'admin'
on conflict do nothing;

insert into public.app_role_permissions (role_id, permission_id)
select r.id, p.id
from public.app_roles r
join public.app_permissions p on p.permission_key in ('finance.create', 'finance.update', 'finance.delete')
where r.code = 'super_admin'
on conflict do nothing;

comment on table public.finance_transactions is
  'Manual admin cashbook. amount_toman stores whole Iranian tomans; no payment gateway or bank sync.';

create or replace function public.finance_summary()
returns table (
  income_toman bigint,
  expense_toman bigint,
  transaction_count bigint
)
language sql
stable
security invoker
set search_path = ''
as $$
  select
    coalesce(sum(amount_toman) filter (where transaction_type = 'income'), 0)::bigint,
    coalesce(sum(amount_toman) filter (where transaction_type = 'expense'), 0)::bigint,
    count(*)::bigint
  from public.finance_transactions;
$$;

revoke all on function public.finance_summary() from public, anon;
grant execute on function public.finance_summary() to authenticated;

comment on function public.finance_summary() is
  'Returns exact totals across all finance rows visible under the caller RLS policies.';
