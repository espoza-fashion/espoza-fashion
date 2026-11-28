create function private.import_product_drafts(p_rows jsonb)
returns integer language plpgsql security definer set search_path = ''
as $$
declare
  row_data jsonb;
  next_product uuid;
  category_id uuid;
  loaded integer := 0;
  product_sku text;
  next_name text;
  next_price numeric;
begin
  if not coalesce(private.is_admin(), false) then
    raise exception using errcode = '42501', message = 'Product administration is restricted.';
  end if;
  if jsonb_typeof(p_rows) is distinct from 'array' or jsonb_array_length(p_rows) not between 1 and 100 then
    raise exception using errcode = '22023', message = 'Import 1–100 products at a time.';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('espoza:product-draft-import',0));

  for row_data in select value from jsonb_array_elements(p_rows) loop
    product_sku := btrim(coalesce(row_data->>'sku',''));
    next_name := btrim(coalesce(row_data->>'name',''));
    next_price := (row_data->>'price')::numeric;
    if length(product_sku) not between 1 and 120 or length(next_name) not between 1 and 180
       or next_price is null or not (next_price between 0 and 1000000) or next_price <> round(next_price,2) then
      raise exception using errcode = '22023', message = 'Invalid draft product name, SKU, or price.';
    end if;
    if exists(select 1 from public.products where lower(btrim(sku)) = lower(product_sku)) then
      raise exception using errcode = '23505', message = 'A product already uses this SKU: ' || product_sku;
    end if;
    select id into category_id from public.categories
    where slug = row_data->>'category' and active limit 1;
    if category_id is null then
      raise exception using errcode = '22023', message = 'Choose an existing active category.';
    end if;
    if jsonb_typeof(row_data->'sizes') is distinct from 'array' or jsonb_array_length(row_data->'sizes') > 30
       or jsonb_typeof(row_data->'colors') is distinct from 'array' or jsonb_array_length(row_data->'colors') > 30 then
      raise exception using errcode = '22023', message = 'Invalid size or color list.';
    end if;

    insert into public.products(name,name_en,name_he,sku,price,category,active,description,description_en,description_he)
    values (next_name,nullif(row_data->>'name_en',''),nullif(row_data->>'name_he',''),product_sku,next_price,
      row_data->>'category',false,nullif(row_data->>'description',''),nullif(row_data->>'description_en',''),nullif(row_data->>'description_he',''))
    returning id into next_product;

    insert into public.product_categories(product_id,category_id) values (next_product,category_id);
    insert into public.product_sizes(product_id,size,sort_order,stock)
    select next_product, part, min(position)-1, 0
    from jsonb_array_elements_text(row_data->'sizes') with ordinality as list(part,position)
    where length(btrim(part)) between 1 and 120 group by part;
    insert into public.product_colors(product_id,name,sort_order)
    select next_product, part, min(position)-1
    from jsonb_array_elements_text(row_data->'colors') with ordinality as list(part,position)
    where length(btrim(part)) between 1 and 120 group by part;
    loaded := loaded + 1;
  end loop;
  return loaded;
end;
$$;

create function public.espoza_import_product_drafts(p_rows jsonb)
returns integer language sql security invoker set search_path = ''
return private.import_product_drafts(p_rows);

revoke execute on function private.import_product_drafts(jsonb), public.espoza_import_product_drafts(jsonb) from public, anon, authenticated;
grant execute on function private.import_product_drafts(jsonb), public.espoza_import_product_drafts(jsonb) to authenticated;
notify pgrst, 'reload schema';
