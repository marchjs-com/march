`reactIsland`, bir March bileşenini React bileşenine çevirir; böylece bir React ya da Next.js uygulaması onu kendi
bileşenlerinden biri gibi kullanır: `<Chart data={rows} onSelect={setRow} />`. Barındıran öğe React'indir; içindeki
March'ındır ve yalnız değişen prop'ların dokunduğu yerleri günceller.

## Ne zaman kullanılır

- Bir React uygulamasını bileşen bileşen March'a taşırken: bir bileşeni `march convert` ile çevirin, `reactIsland` ile
  sarın ve React bileşeninin yerinde kullanın.
- Bir React ya da Next.js uygulamasında bir March bileşeni (tablo, editör, grafik) kullanırken.

## Nasıl çalışır

`reactIsland(React, Comp, { tag, className })` bir fonksiyon bileşeni döndürür. Uygulamanızın kendi React modülünü
verirsiniz; böylece March'ın React bağımlılığı olmaz ve elinizdeki sürümle çalışır. Tarayıcıdaki ilk çizimden sonra
March bileşenini barındıran öğeye bağlar (`mountIsland`); her çizimde prop'ları aktarır (`update`: yalnız değişen
değerler March'a çizdirir); React onu kaldırdığında ada efektleriyle birlikte kaldırılır. `children` React'indir ve
March'a geçmez.

Sunucuda boş barındırıcıyı (`<div data-march-island="">`) çizer ve tarayıcıda bağlanır; böylece sunucu çizimi ve
hydration çalışır. Next.js App Router'da sarmalayıcıyı `"use client"` ile başlayan bir dosyada oluşturun.

## Örnek

```tsx
"use client";
import * as React from "react";
import { reactIsland } from "march/island";
import { SalesChart as MarchSalesChart } from "./march/SalesChart.tsx";

export const SalesChart = reactIsland(React, MarchSalesChart, { className: "sales" });

export function Dashboard({ rows }: { rows: { month: string; total: number }[] }) {
  const [picked, setPicked] = React.useState<string | null>(null);
  return (
    <section>
      <SalesChart rows={rows} onSelect={(row: { month: string }) => setPicked(row.month)} />
      <p>{picked ?? "Pick a month"}</p>
    </section>
  );
}
```

## Sık yapılan hatalar

- `reactIsland`'ı bir bileşenin içinde çağırmak: her çizimde yeni bir bileşen türü oluşur ve React onu yeniden bağlar.
  Modül düzeyinde bir kez oluşturun.
- React öğelerini prop ya da children olarak vermek: March onları çizemez; veri ve geri çağırmalar verin.
- Next.js'te bir sunucu bileşeninde kullanmak: sarmalayıcı tarayıcıya ihtiyaç duyar; `"use client"` dosyasına koyun.
