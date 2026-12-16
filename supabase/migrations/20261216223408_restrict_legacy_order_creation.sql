-- The live storefront uses espoza_checkout_order. Keep the inventory
-- implementation callable by its existing owner and internal checkout chain.
revoke execute on function
  public.espoza_create_order_with_inventory(jsonb),
  public.espoza_create_order_once(uuid, jsonb)
from public, anon, authenticated;
