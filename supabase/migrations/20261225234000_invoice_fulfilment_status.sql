-- The dashboard can move a new order straight to fulfilment. Use the same
-- immutable invoice for every subsequent change. Leave historic orders untouched.
create or replace trigger freeze_approved_invoice
after insert or update of status on public.orders
for each row when (new.status in ('confirmed','preparing','processing','shipped','in_transit','completed'))
execute function private.freeze_invoice();
