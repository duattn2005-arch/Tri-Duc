import { cache } from "react";
import { createClient } from "./supabase/server";
import type { Product } from "./catalog";

// Danh mục sản phẩm (1 lần mỗi request)
export const getProducts = cache(async (): Promise<Product[]> => {
  const supabase = await createClient();
  const { data } = await supabase.from("products").select("*").order("sort").order("name");
  return (data ?? []) as Product[];
});
