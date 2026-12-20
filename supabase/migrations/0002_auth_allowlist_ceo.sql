create table if not exists internal.role_allowlist (email text primary key, full_name text not null, role public.dashboard_role not null);
insert into internal.role_allowlist values ('alex@alexgarlo.com','Alex Garlo','ceo') on conflict (email) do update set role=excluded.role;
create or replace function internal.provision_dashboard_user() returns trigger language plpgsql security definer set search_path='' as $$
declare r record;
begin
  select * into r from internal.role_allowlist where lower(email)=lower(new.email);
  if found then
    insert into public.dashboard_users(user_id,email,full_name,role) values (new.id,new.email,r.full_name,r.role)
    on conflict (user_id) do update set role=excluded.role, is_active=true;
  end if;
  return new;
end $$;
revoke all on function internal.provision_dashboard_user() from public;
drop trigger if exists trg_provision_dashboard_user on auth.users;
create trigger trg_provision_dashboard_user after insert or update of email on auth.users for each row execute function internal.provision_dashboard_user();
