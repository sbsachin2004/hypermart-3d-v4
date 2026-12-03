#!/usr/bin/env node
/**
 * Migrates HyperMart 3D local JSON store (data/store.json) & catalog.mjs
 * into Supabase PostgreSQL + Storage.
 * Usage: node scripts/migrate-store-to-supabase.mjs
 */
import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createClient } from '@supabase/supabase-js';
import { products as defaultProducts, sections as defaultSections } from '../catalog.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dataFile = process.env.DATA_FILE || path.join(ROOT, 'data', 'store.json');

const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error('Supabase migration skipped: set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env');
  process.exit(1);
}

const supabase = createClient(url, key, { auth: { persistSession: false } });
const store = fs.existsSync(dataFile)
  ? JSON.parse(fs.readFileSync(dataFile, 'utf8'))
  : { products: defaultProducts, users: [], orders: [], wishlists: {} };

async function run() {
  console.log(`Migrating ${store.products.length} products and ${defaultSections.length} sections to Supabase...`);

  for (const s of defaultSections) {
    await supabase.from('categories').upsert({ name: s.name }, { onConflict: 'name' });
    const { data: secRow } = await supabase
      .from('supermarket_sections')
      .upsert({ name: s.name, color: s.color, x: s.x, z: s.z }, { onConflict: 'name' })
      .select()
      .maybeSingle();
    if (secRow) {
      await supabase.from('supermarket_aisles').upsert(
        { section_id: secRow.id, number: s.aisle, label: s.name },
        { onConflict: 'number' }
      );
    }
  }

  const { data: cats } = await supabase.from('categories').select('id, name');
  const catMap = new Map((cats || []).map((c) => [c.name, c.id]));

  for (const p of store.products) {
    const sec = defaultSections.find((s) => s.id === p.section);
    const { data: prodRow, error } = await supabase
      .from('products')
      .upsert({
        sku: p.sku,
        category_id: sec ? catMap.get(sec.name) : null,
        name: p.name,
        brand: p.brand,
        unit: p.unit,
        description: p.description,
        mrp: p.mrp,
        price: p.price,
        active: p.active !== false,
      }, { onConflict: 'sku' })
      .select()
      .single();
    if (error) throw error;
    await supabase.from('inventory').upsert({ product_id: prodRow.id, stock: p.stock }, { onConflict: 'product_id' });
  }

  // Default advertisements matching HyperMart facade slots
  const ads = [
    { slot: 'facade_left', title: 'Fresh Groceries Everyday', subtitle: 'Farm to Shelf Produce', active: true },
    { slot: 'facade_right', title: 'Big Savings Everyday', subtitle: 'Selected Grocery Lines', highlight: '50% OFF', active: true },
  ];
  for (const ad of ads) {
    await supabase.from('advertisements').upsert(ad, { onConflict: 'slot' });
  }

  console.log('Supabase migration completed successfully.');
}

run().catch((err) => {
  console.error('Migration failed:', err);
  process.exit(1);
});
