import React, { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { v4 as uuidv4 } from "uuid";
import { Download, Upload, Plus, Package, ArrowDownToLine, ArrowUpFromLine, Trash2, Pencil, Search, Layers, Tag, DollarSign, BarChart3, RefreshCcw, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { toast } from "sonner";

/**
 * INVENTORY APP (Local-first)
 * --------------------------------------------------------
 * - Single-file React app using localStorage for persistence
 * - Manage Products, Categories, and Stock Movements (IN/OUT)
 * - KPI Dashboard, Low-stock alerts, Search/Filter, Import/Export JSON, CSV export
 * - Clean UI with shadcn/ui + Tailwind. No backend required to try.
 * - Later, you can connect to an API (Express, Laravel, or Nest) using the adapters at the bottom.
 */

// -------------------------------
// Types
// -------------------------------
const nowISO = () => new Date().toISOString();

/** @typedef {{ id: string, name: string }} Category */
/** @typedef {{ id: string, sku: string, name: string, categoryId: string|null, price: number, stock: number, minStock: number }} Product */
/** @typedef {{ id: string, productId: string, type: 'IN'|'OUT', qty: number, note?: string, date: string }} Movement */

// -------------------------------
// Storage helpers (localStorage)
// -------------------------------
const LS_KEYS = {
  products: "inv.products",
  categories: "inv.categories",
  movements: "inv.movements",
};

const readLS = (key, fallback) => {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
};

const writeLS = (key, value) => localStorage.setItem(key, JSON.stringify(value));

// -------------------------------
// Seed data (optional)
// -------------------------------
const defaultCategories = [
  { id: uuidv4(), name: "Umum" },
  { id: uuidv4(), name: "Elektronik" },
  { id: uuidv4(), name: "ATK" },
];

const defaultProducts = (cats) => [
  { id: uuidv4(), sku: "SKU-001", name: "Bolpoin Biru", categoryId: cats[2]?.id ?? null, price: 3500, stock: 120, minStock: 20 },
  { id: uuidv4(), sku: "SKU-002", name: "Kertas A4 80gsm", categoryId: cats[2]?.id ?? null, price: 65000, stock: 35, minStock: 10 },
  { id: uuidv4(), sku: "SKU-003", name: "Flashdisk 32GB", categoryId: cats[1]?.id ?? null, price: 75000, stock: 15, minStock: 5 },
];

// -------------------------------
// UI Utilities
// -------------------------------
const currency = (n) => new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(n ?? 0);
const compact = (n) => new Intl.NumberFormat("en", { notation: "compact" }).format(n ?? 0);

function useLocalState(key, initialValue) {
  const [state, setState] = useState(() => readLS(key, typeof initialValue === "function" ? initialValue() : initialValue));
  useEffect(() => { writeLS(key, state); }, [key, state]);
  return [state, setState];
}

// -------------------------------
// Main App
// -------------------------------
export default function InventoryApp() {
  const [categories, setCategories] = useLocalState(LS_KEYS.categories, () => defaultCategories);
  const [products, setProducts] = useLocalState(LS_KEYS.products, () => defaultProducts(categories));
  const [movements, setMovements] = useLocalState(LS_KEYS.movements, () => []);

  const [query, setQuery] = useState("");
  const [catFilter, setCatFilter] = useState("all");
  const [tab, setTab] = useState("products");

  // Derived values
  const lowStock = useMemo(
    () => products.filter((p) => p.stock <= (p.minStock ?? 0)),
    [products]
  );

  const kpi = useMemo(() => {
    const items = products.length;
    const totalStock = products.reduce((s, p) => s + (p.stock ?? 0), 0);
    const invValue = products.reduce((s, p) => s + (p.stock * (p.price ?? 0)), 0);
    return { items, totalStock, invValue };
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = query.trim().toLowerCase();
    return products.filter((p) => {
      const matchesQ = !q || [p.sku, p.name].some((x) => x?.toLowerCase().includes(q));
      const matchesC = catFilter === "all" || p.categoryId === catFilter;
      return matchesQ && matchesC;
    });
  }, [products, query, catFilter]);

  // CRUD: Categories
  const addCategory = (name) => {
    const c = { id: uuidv4(), name: name.trim() };
    setCategories((prev) => [...prev, c]);
    toast.success("Kategori ditambahkan");
  };

  const deleteCategory = (id) => {
    // Prevent deletion if used by a product
    const used = products.some((p) => p.categoryId === id);
    if (used) return toast.error("Kategori dipakai produk. Ubah kategori produk terlebih dahulu.");
    setCategories((prev) => prev.filter((c) => c.id !== id));
    toast.success("Kategori dihapus");
  };

  // CRUD: Products
  const upsertProduct = (product) => {
    if (!product.name?.trim()) return toast.error("Nama produk wajib diisi");
    if (!product.sku?.trim()) return toast.error("SKU wajib diisi");
    if (product.price < 0 || product.stock < 0) return toast.error("Harga/stock tidak valid");

    setProducts((prev) => {
      const exists = prev.some((p) => p.id === product.id);
      if (exists) {
        return prev.map((p) => (p.id === product.id ? product : p));
      }
      return [{ ...product, id: uuidv4() }, ...prev];
    });
    toast.success("Produk disimpan");
  };

  const editProduct = (id, patch) => {
    setProducts((prev) => prev.map((p) => (p.id === id ? { ...p, ...patch } : p)));
  };

  const deleteProduct = (id) => {
    setProducts((prev) => prev.filter((p) => p.id !== id));
    setMovements((prev) => prev.filter((m) => m.productId !== id));
    toast.success("Produk & histori stok dihapus");
  };

  // Stock Movements
  const addMovement = ({ productId, type, qty, note }) => {
    const product = products.find((p) => p.id === productId);
    if (!product) return toast.error("Produk tidak ditemukan");
    if (qty <= 0) return toast.error("Qty harus > 0");

    // Calculate new stock
    const newStock = type === "IN" ? product.stock + qty : product.stock - qty;
    if (newStock < 0) return toast.error("Stock tidak cukup");

    const m = /** @type {Movement} */ ({ id: uuidv4(), productId, type, qty, note, date: nowISO() });
    setMovements((prev) => [m, ...prev]);
    editProduct(productId, { stock: newStock });
    toast.success(type === "IN" ? "Barang masuk dicatat" : "Barang keluar dicatat");
  };

  // Import/Export
  const exportJSON = () => {
    const data = { products, categories, movements, exportedAt: nowISO() };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `inventory-export-${new Date().toISOString().slice(0,10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const exportCSV = () => {
    const header = ["SKU","Nama","Kategori","Harga","Stock","MinStock","Nilai"];
    const rows = products.map((p) => [
      p.sku,
      p.name,
      categories.find((c) => c.id === p.categoryId)?.name ?? "-",
      String(p.price),
      String(p.stock),
      String(p.minStock ?? 0),
      String(p.stock * (p.price ?? 0))
    ]);
    const csv = [header, ...rows].map((r) => r.map((v) => `"${String(v).replace(/"/g,'""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `inventory-products-${new Date().toISOString().slice(0,10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const importJSON = async (file) => {
    try {
      const text = await file.text();
      const data = JSON.parse(text);
      if (!data.products || !data.categories || !data.movements) throw new Error("File tidak valid");
      setProducts(data.products);
      setCategories(data.categories);
      setMovements(data.movements);
      toast.success("Data berhasil diimport");
    } catch (e) {
      toast.error("Gagal import: " + e.message);
    }
  };

  const resetAll = () => {
    if (!confirm("Reset semua data? Tindakan ini tidak bisa dibatalkan.")) return;
    const cats = defaultCategories;
    setCategories(cats);
    setProducts(defaultProducts(cats));
    setMovements([]);
    toast("Data direset ke contoh awal");
  };

  return (
    <TooltipProvider>
      <div className="min-h-screen bg-gray-50 p-6">
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }} className="mx-auto max-w-7xl space-y-6">
          <header className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-semibold">Inventory App</h1>
              <p className="text-sm text-muted-foreground">CRUD Produk • Stock IN/OUT • Laporan • Import/Export</p>
            </div>
            <div className="flex items-center gap-2">
              <Button variant="secondary" onClick={exportCSV} className="rounded-2xl"><Download className="mr-2 h-4 w-4"/> Export CSV</Button>
              <Button variant="secondary" onClick={exportJSON} className="rounded-2xl"><Download className="mr-2 h-4 w-4"/> Export JSON</Button>
              <label className="inline-flex">
                <input type="file" accept="application/json" className="hidden" onChange={(e) => e.target.files?.[0] && importJSON(e.target.files[0])} />
                <Button asChild className="rounded-2xl"><span><Upload className="mr-2 h-4 w-4"/> Import JSON</span></Button>
              </label>
              <Button variant="destructive" onClick={resetAll} className="rounded-2xl"><RefreshCcw className="mr-2 h-4 w-4"/> Reset</Button>
            </div>
          </header>

          <Dashboard kpi={kpi} lowStockCount={lowStock.length} />

          <Tabs value={tab} onValueChange={setTab} className="space-y-4">
            <TabsList>
              <TabsTrigger value="products">Produk</TabsTrigger>
              <TabsTrigger value="movements">Barang Masuk/Keluar</TabsTrigger>
              <TabsTrigger value="categories">Kategori</TabsTrigger>
              <TabsTrigger value="reports">Laporan</TabsTrigger>
            </TabsList>

            <TabsContent value="products">
              <ProductsSection
                products={filteredProducts}
                allProducts={products}
                categories={categories}
                onUpsert={upsertProduct}
                onDelete={deleteProduct}
                query={query}
                setQuery={setQuery}
                catFilter={catFilter}
                setCatFilter={setCatFilter}
              />

              {lowStock.length > 0 && (
                <Card className="mt-4 border-amber-300">
                  <CardHeader className="flex-row items-center justify-between">
                    <div>
                      <CardTitle className="flex items-center gap-2 text-amber-700"><AlertTriangle className="h-5 w-5"/> Stok Rendah</CardTitle>
                      <CardDescription>Produk yang stock-nya di bawah atau sama dengan batas minimum.</CardDescription>
                    </div>
                  </CardHeader>
                  <CardContent className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
                    {lowStock.map((p) => (
                      <div key={p.id} className="rounded-2xl border p-3">
                        <div className="flex items-center justify-between">
                          <div>
                            <div className="font-medium">{p.name}</div>
                            <div className="text-sm text-muted-foreground">SKU: {p.sku}</div>
                          </div>
                          <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-medium text-amber-800">{p.stock} pcs</span>
                        </div>
                        <div className="mt-2 text-xs text-muted-foreground">Min: {p.minStock}</div>
                      </div>
                    ))}
                  </CardContent>
                </Card>
              )}
            </TabsContent>

            <TabsContent value="movements">
              <MovementsSection products={products} movements={movements} onAdd={addMovement} />
            </TabsContent>

            <TabsContent value="categories">
              <CategoriesSection categories={categories} onAdd={addCategory} onDelete={deleteCategory} />
            </TabsContent>

            <TabsContent value="reports">
              <ReportsSection products={products} movements={movements} categories={categories} />
            </TabsContent>
          </Tabs>
        </motion.div>
      </div>
    </TooltipProvider>
  );
}

// -------------------------------
// Dashboard
// -------------------------------
function KPICard({ title, value, icon: Icon, desc }) {
  return (
    <Card className="rounded-2xl">
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-base font-medium">{title}</CardTitle>
        <Icon className="h-5 w-5 text-muted-foreground" />
      </CardHeader>
      <CardContent>
        <div className="text-2xl font-bold">{value}</div>
        <p className="text-xs text-muted-foreground">{desc}</p>
      </CardContent>
    </Card>
  );
}

function Dashboard({ kpi, lowStockCount }) {
  return (
    <section className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
      <KPICard title="Total Produk" value={kpi.items} icon={Package} desc="Jumlah SKU terdaftar" />
      <KPICard title="Total Stok" value={compact(kpi.totalStock)} icon={Layers} desc="Semua stok digabung" />
      <KPICard title="Nilai Persediaan" value={currency(kpi.invValue)} icon={DollarSign} desc="Harga x Stok" />
      <KPICard title="Stok Rendah" value={lowStockCount} icon={AlertTriangle} desc="Butuh restock" />
    </section>
  );
}

// -------------------------------
// Products Section
// -------------------------------
function ProductsSection({ products, allProducts, categories, onUpsert, onDelete, query, setQuery, catFilter, setCatFilter }) {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);

  const startNew = () => { setEditing({ id: uuidv4(), sku: "", name: "", categoryId: null, price: 0, stock: 0, minStock: 0 }); setOpen(true); };
  const startEdit = (p) => { setEditing(p); setOpen(true); };

  return (
    <section className="space-y-4">
      <Card className="rounded-2xl">
        <CardHeader className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
          <div className="flex items-center gap-2">
            <div className="relative w-72">
              <Search className="absolute left-2 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input placeholder="Cari nama atau SKU..." className="pl-8" value={query} onChange={(e) => setQuery(e.target.value)} />
            </div>
            <Select value={catFilter} onValueChange={setCatFilter}>
              <SelectTrigger className="w-48">
                <SelectValue placeholder="Filter kategori" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Semua Kategori</SelectItem>
                {categories.map((c) => (<SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex items-center gap-2">
            <Dialog open={open} onOpenChange={setOpen}>
              <DialogTrigger asChild>
                <Button className="rounded-2xl" onClick={startNew}><Plus className="mr-2 h-4 w-4"/> Produk Baru</Button>
              </DialogTrigger>
              <DialogContent className="sm:max-w-lg">
                <DialogHeader>
                  <DialogTitle>{editing?.id && allProducts.some(p=>p.id===editing.id) ? "Edit Produk" : "Produk Baru"}</DialogTitle>
                </DialogHeader>
                <ProductForm
                  value={editing}
                  categories={categories}
                  onChange={setEditing}
                  onSubmit={() => { onUpsert(editing); setOpen(false); }}
                />
              </DialogContent>
            </Dialog>
          </div>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-muted-foreground">
                  <th className="p-2">SKU</th>
                  <th className="p-2">Nama</th>
                  <th className="p-2">Kategori</th>
                  <th className="p-2">Harga</th>
                  <th className="p-2">Stock</th>
                  <th className="p-2">Min</th>
                  <th className="p-2">Nilai</th>
                  <th className="p-2">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {products.map((p) => (
                  <tr key={p.id} className="border-b last:border-0">
                    <td className="p-2 font-mono">{p.sku}</td>
                    <td className="p-2">{p.name}</td>
                    <td className="p-2">{categories.find((c) => c.id === p.categoryId)?.name ?? '-'}</td>
                    <td className="p-2">{currency(p.price)}</td>
                    <td className="p-2">{p.stock}</td>
                    <td className="p-2">{p.minStock}</td>
                    <td className="p-2">{currency(p.stock * (p.price ?? 0))}</td>
                    <td className="p-2">
                      <div className="flex items-center gap-1">
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <Button variant="ghost" size="icon" className="rounded-full" onClick={() => startEdit(p)}>
                              <Pencil className="h-4 w-4" />
                            </Button>
                          </TooltipTrigger>
                          <TooltipContent>Edit</TooltipContent>
                        </Tooltip>
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <Button variant="ghost" size="icon" className="rounded-full" onClick={() => onDelete(p.id)}>
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </TooltipTrigger>
                          <TooltipContent>Hapus</TooltipContent>
                        </Tooltip>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </section>
  );
}

function ProductForm({ value, onChange, onSubmit, categories }) {
  const update = (patch) => onChange({ ...value, ...patch });
  return (
    <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); onSubmit?.(); }}>
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <div>
          <Label>SKU</Label>
          <Input value={value?.sku ?? ""} onChange={(e) => update({ sku: e.target.value })} placeholder="Contoh: SKU-001" required />
        </div>
        <div>
          <Label>Nama Produk</Label>
          <Input value={value?.name ?? ""} onChange={(e) => update({ name: e.target.value })} placeholder="Nama produk" required />
        </div>
        <div>
          <Label>Kategori</Label>
          <Select value={value?.categoryId ?? "none"} onValueChange={(v) => update({ categoryId: v === "none" ? null : v })}>
            <SelectTrigger>
              <SelectValue placeholder="Pilih kategori" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none">—</SelectItem>
              {categories.map((c) => (<SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>))}
            </SelectContent>
          </Select>
        </div>
        <div>
          <Label>Harga Satuan</Label>
          <Input type="number" min={0} value={value?.price ?? 0} onChange={(e) => update({ price: Number(e.target.value) })} />
        </div>
        <div>
          <Label>Stok</Label>
          <Input type="number" min={0} value={value?.stock ?? 0} onChange={(e) => update({ stock: Number(e.target.value) })} />
        </div>
        <div>
          <Label>Stok Minimum</Label>
          <Input type="number" min={0} value={value?.minStock ?? 0} onChange={(e) => update({ minStock: Number(e.target.value) })} />
        </div>
      </div>
      <div className="flex justify-end gap-2 pt-2">
        <Button type="button" variant="secondary" className="rounded-2xl" onClick={() => onChange(null)}>Batal</Button>
        <Button type="submit" className="rounded-2xl">Simpan</Button>
      </div>
    </form>
  );
}

// -------------------------------
// Movements (Stock IN/OUT)
// -------------------------------
function MovementsSection({ products, movements, onAdd }) {
  const [productId, setProductId] = useState(products[0]?.id ?? "");
  const [type, setType] = useState("IN");
  const [qty, setQty] = useState(1);
  const [note, setNote] = useState("");

  useEffect(() => { if (!products.find(p=>p.id===productId) && products[0]) setProductId(products[0].id); }, [products]);

  const submit = (e) => { e.preventDefault(); onAdd({ productId, type, qty: Number(qty), note }); setQty(1); setNote(""); };

  return (
    <section className="space-y-4">
      <Card className="rounded-2xl">
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><BarChart3 className="h-5 w-5"/> Catat Barang Masuk/Keluar</CardTitle>
          <CardDescription>Update stok melalui transaksi pergerakan barang.</CardDescription>
        </CardHeader>
        <CardContent>
          <form className="grid grid-cols-1 gap-3 md:grid-cols-4" onSubmit={submit}>
            <div>
              <Label>Produk</Label>
              <Select value={productId} onValueChange={setProductId}>
                <SelectTrigger>
                  <SelectValue placeholder="Pilih produk" />
                </SelectTrigger>
                <SelectContent className="max-h-64 overflow-auto">
                  {products.map((p) => (<SelectItem key={p.id} value={p.id}>{p.name} · <span className="font-mono">{p.sku}</span></SelectItem>))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Jenis</Label>
              <Select value={type} onValueChange={setType}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="IN"><span className="inline-flex items-center gap-1"><ArrowDownToLine className="h-4 w-4"/> IN (Masuk)</span></SelectItem>
                  <SelectItem value="OUT"><span className="inline-flex items-center gap-1"><ArrowUpFromLine className="h-4 w-4"/> OUT (Keluar)</span></SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Qty</Label>
              <Input type="number" min={1} value={qty} onChange={(e) => setQty(e.target.value)} />
            </div>
            <div>
              <Label>Catatan</Label>
              <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="(opsional)" />
            </div>
            <div className="md:col-span-4 flex justify-end">
              <Button type="submit" className="rounded-2xl">Catat</Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card className="rounded-2xl">
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><Tag className="h-5 w-5"/> Riwayat Pergerakan</CardTitle>
          <CardDescription>Histori barang masuk/keluar terbaru.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-muted-foreground">
                  <th className="p-2">Tanggal</th>
                  <th className="p-2">Produk</th>
                  <th className="p-2">Jenis</th>
                  <th className="p-2">Qty</th>
                  <th className="p-2">Catatan</th>
                </tr>
              </thead>
              <tbody>
                {movements.map((m) => {
                  const p = products.find((x) => x.id === m.productId);
                  return (
                    <tr key={m.id} className="border-b last:border-0">
                      <td className="p-2">{new Date(m.date).toLocaleString("id-ID")}</td>
                      <td className="p-2">{p?.name ?? '-'}</td>
                      <td className="p-2">{m.type === 'IN' ? 'IN (Masuk)' : 'OUT (Keluar)'}</td>
                      <td className="p-2">{m.qty}</td>
                      <td className="p-2">{m.note ?? ''}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </section>
  );
}

// -------------------------------
// Categories
// -------------------------------
function CategoriesSection({ categories, onAdd, onDelete }) {
  const [name, setName] = useState("");
  return (
    <section className="space-y-4">
      <Card className="rounded-2xl">
        <CardHeader>
          <CardTitle>Kategori</CardTitle>
          <CardDescription>Kelompokkan produk untuk memudahkan filter dan laporan.</CardDescription>
        </CardHeader>
        <CardContent>
          <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (name.trim()) { onAdd(name); setName(""); } }}>
            <Input placeholder="Nama kategori" value={name} onChange={(e) => setName(e.target.value)} className="max-w-sm" />
            <Button type="submit" className="rounded-2xl"><Plus className="mr-2 h-4 w-4"/> Tambah</Button>
          </form>
          <div className="mt-4 overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-muted-foreground">
                  <th className="p-2">Nama</th>
                  <th className="p-2">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {categories.map((c) => (
                  <tr key={c.id} className="border-b last:border-0">
                    <td className="p-2">{c.name}</td>
                    <td className="p-2">
                      <Button variant="ghost" size="icon" className="rounded-full" onClick={() => onDelete(c.id)}><Trash2 className="h-4 w-4"/></Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </section>
  );
}

// -------------------------------
// Reports
// -------------------------------
function ReportsSection({ products, movements, categories }) {
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [productId, setProductId] = useState("all");

  const filtered = useMemo(() => {
    const f = from ? new Date(from) : null;
    const t = to ? new Date(to) : null;
    return movements.filter((m) => {
      const d = new Date(m.date);
      const okDate = (!f || d >= f) && (!t || d <= t);
      const okProd = productId === "all" || m.productId === productId;
      return okDate && okProd;
    });
  }, [movements, from, to, productId]);

  const totals = useMemo(() => {
    const sumIn = filtered.filter(m=>m.type==='IN').reduce((s,m)=>s+m.qty,0);
    const sumOut = filtered.filter(m=>m.type==='OUT').reduce((s,m)=>s+m.qty,0);
    const value = filtered.reduce((s,m)=>{
      const p = products.find(x=>x.id===m.productId);
      return s + (m.qty * (p?.price ?? 0)) * (m.type==='IN' ? 1 : -1);
    },0);
    return { sumIn, sumOut, value };
  }, [filtered, products]);

  const exportReportCSV = () => {
    const header = ["Tanggal","SKU","Produk","Jenis","Qty","Harga","Subtotal"];
    const rows = filtered.map((m)=>{
      const p = products.find(x=>x.id===m.productId);
      const price = p?.price ?? 0;
      const subtotal = (m.type==='IN'?1:-1) * price * m.qty;
      return [new Date(m.date).toLocaleString('id-ID'), p?.sku ?? '-', p?.name ?? '-', m.type, String(m.qty), String(price), String(subtotal)];
    });
    const csv = [header, ...rows].map(r=>r.map(v=>`"${String(v).replace(/"/g,'""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `inventory-report-${new Date().toISOString().slice(0,10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <section className="space-y-4">
      <Card className="rounded-2xl">
        <CardHeader>
          <CardTitle>Laporan Pergerakan</CardTitle>
          <CardDescription>Filter berdasarkan tanggal dan produk lalu export CSV.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-5">
            <div>
              <Label>Dari tanggal</Label>
              <Input type="date" value={from} onChange={(e)=>setFrom(e.target.value)} />
            </div>
            <div>
              <Label>Sampai tanggal</Label>
              <Input type="date" value={to} onChange={(e)=>setTo(e.target.value)} />
            </div>
            <div className="md:col-span-2">
              <Label>Produk</Label>
              <Select value={productId} onValueChange={setProductId}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="max-h-64">
                  <SelectItem value="all">Semua Produk</SelectItem>
                  {products.map(p=> (<SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex items-end">
              <Button onClick={exportReportCSV} className="w-full rounded-2xl"><Download className="mr-2 h-4 w-4"/> Export CSV</Button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <Card className="rounded-2xl">
              <CardHeader className="pb-2"><CardTitle className="text-base">Total Masuk</CardTitle></CardHeader>
              <CardContent className="text-2xl font-bold">{compact(totals.sumIn)} pcs</CardContent>
            </Card>
            <Card className="rounded-2xl">
              <CardHeader className="pb-2"><CardTitle className="text-base">Total Keluar</CardTitle></CardHeader>
              <CardContent className="text-2xl font-bold">{compact(totals.sumOut)} pcs</CardContent>
            </Card>
            <Card className="rounded-2xl">
              <CardHeader className="pb-2"><CardTitle className="text-base">Nilai Bersih</CardTitle></CardHeader>
              <CardContent className="text-2xl font-bold">{currency(totals.value)}</CardContent>
            </Card>
          </div>

          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-muted-foreground">
                  <th className="p-2">Tanggal</th>
                  <th className="p-2">SKU</th>
                  <th className="p-2">Produk</th>
                  <th className="p-2">Jenis</th>
                  <th className="p-2">Qty</th>
                  <th className="p-2">Harga</th>
                  <th className="p-2">Subtotal</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((m)=>{
                  const p = products.find(x=>x.id===m.productId);
                  const price = p?.price ?? 0;
                  const subtotal = (m.type==='IN'?1:-1) * price * m.qty;
                  return (
                    <tr key={m.id} className="border-b last:border-0">
                      <td className="p-2">{new Date(m.date).toLocaleString('id-ID')}</td>
                      <td className="p-2 font-mono">{p?.sku ?? '-'}</td>
                      <td className="p-2">{p?.name ?? '-'}</td>
                      <td className="p-2">{m.type}</td>
                      <td className="p-2">{m.qty}</td>
                      <td className="p-2">{currency(price)}</td>
                      <td className="p-2">{currency(subtotal)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </section>
  );
}

// -------------------------------
// Optional: API adapter (sketch)
// -------------------------------
/**
 * To connect with a backend later, create functions like below and replace useLocalState with SWR/React Query calls.
 * Example endpoints:
 *  GET /api/products, POST /api/products, PUT /api/products/:id, DELETE /api/products/:id
 *  GET /api/categories, POST /api/categories, ...
 *  POST /api/movements
 * Then handle stock calculations on the server for data integrity.
 */
// const api = {
//   async listProducts() { return fetch('/api/products').then(r=>r.json()); },
//   async upsertProduct(p) { return fetch('/api/products' + (p.id?`/${p.id}`:''), { method: p.id?'PUT':'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify(p) }).then(r=>r.json()); },
// };
{
  "name": "inventory-app",
  "version": "1.0.0",
  "private": true,
  "scripts": {
    "dev": "vite",
    "build": "vite build",
    "preview": "vite preview"
  },
  "dependencies": {
    "react": "^18.0.0",
    "react-dom": "^18.0.0"
  },
  "devDependencies": {
    "vite": "^5.0.0",
    "@vitejs/plugin-react": "^4.0.0"
  }
}
