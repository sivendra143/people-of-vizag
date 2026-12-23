-- People of Vizag — reject an application from the review queue.
--
-- The review queue used to POST to /api/admin/reject, a server route this fork does not have, so
-- REJECT did nothing on a static build. approve_application() already ran from the browser with the
-- publishable key because it checks is_admin() itself; this gives reject the same shape.
--
-- Paid applications are refused here: refunding needs the payment provider's secret, which the
-- browser must never hold. They come back as needs_refund for a human to handle.
--
-- Safe to re-run.

create or replace function public.reject_application(p_id uuid, p_reason text default null)
returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare
  a public.applications;
begin
  if not public.is_admin() then
    return jsonb_build_object('ok', false, 'status', 'not_admin');
  end if;

  select * into a from public.applications where id = p_id for update;
  if not found then
    return jsonb_build_object('ok', false, 'status', 'not_found');
  end if;

  if a.status = 'rejected' then
    return jsonb_build_object('ok', true, 'status', 'rejected');
  end if;

  if a.payment_id is not null then
    return jsonb_build_object('ok', false, 'status', 'needs_refund');
  end if;

  update public.applications
     set status = 'rejected',
         reason = coalesce(p_reason, reason),
         decided_at = now()
   where id = p_id;

  return jsonb_build_object('ok', true, 'status', 'rejected');
end $$;

revoke execute on function public.reject_application(uuid, text) from public, anon;
grant execute on function public.reject_application(uuid, text) to authenticated;
