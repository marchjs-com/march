`groupRows(rows, levels, options?)`, düz bir satır listesini **gruplanmış ve düzleştirilmiş bir listeye** çevirir: her grup için
bir başlık öğesi (grubun değeri, satır sayısı ve toplamlarıyla), ardından grup açıksa alt grupları ya da satırları gelir.
Böylece bir tablo ya da liste bu tek listeyi baştan sona çizebilir, girinti için `depth` kullanır. DataGrid'in satır
gruplamasının motorudur ve saftır (DOM ve sinyal yok).

## Ne zaman kullanılır

- Bir ya da birkaç sütuna göre gruplanmış ("önce departman, sonra yıl"), katlanabilir gruplu ve grup toplamlı grid, liste
  ya da rapor.
- Yalnızca tüm satırlar üzerinde toplam: `aggregate` / `aggregates`.
- Başlıksız ve katlanmasız gruplama: düz bir `Map` ya da `Object.groupBy` yeterli.

## Nasıl çalışır

- `levels` sırayla gruplama düzeyleridir (dıştaki önce). Her birinde `key` (düzeyin kimliği ve etiketi), grup değerini okuyan
  `value(row)` ve isteğe bağlı gösterim için `label(value)` fonksiyonu vardır (gruplamayı etkilemez). Her başlık sonucu
  `label` olarak taşır: `label(value)`, `label` fonksiyonu yoksa değerin kendisi.
- Satırlar **ilk göründükleri sırayla** kovalara ayrılır ve grup içinde sıralarını korur. Grupları sıralamak için
  satırları önceden sırala. `Date` değerleri zaman damgasına göre, `null` ve `undefined` birlikte gruplanır.
- Sonuç iki tür öğeden oluşan bir listedir. **Başlık** `{ kind: "group", id, level, depth, value, label, rows, count, aggregates,
  open }`: `id` değerlerin yoludur ("Sales/2026"), `rows` alt gruplar dahil gruptaki tüm satırlar, `aggregates` istediğin
  toplamlar. **Satır** `{ kind: "row", row, depth }`; `depth` düzey sayısına eşittir.
- Katlama: `options.collapsed(id)` true dönerse grup kapalı sayılır (`open: false`) ve içeriği listeye girmez. Kapalı
  kimlikler kümesini bir sinyalde tut ve listeyi ondan yeniden hesapla.
- `options.aggregates`, `aggregates()` ile aynı `GroupAggregate` listesidir ve her grup için hesaplanır.

## Parametreler

- `rows` — gruplanacak satırlar.
- `levels` — `GroupLevel[]`: `{ key, value, label? }`.
- `options.aggregates` — grup başına rakamlar.
- `options.collapsed` — `(id) => boolean`.

## Dönüş değeri

`GroupItem[]`: görüntüleme sırasıyla başlıklar ve satırlar.

## Örnek

```tsx
import { groupRows } from "march/data";
import { For } from "march";

const people = [
  { name: "Ada", dept: "R&D", salary: 90 },
  { name: "Bo", dept: "Sales", salary: 60 },
  { name: "Cy", dept: "R&D", salary: 80 },
];
let $closed = new Set<string>();

const $items = groupRows(people, [{ key: "dept", value: (p) => p.dept }], {
  aggregates: [{ key: "payroll", value: (p) => p.salary, aggregate: "sum" }],
  collapsed: (id) => $closed.has(id),
});

export const List = () => (
  <ul>
    <For each={$items}>
      {(item) => (
        <li style={{ paddingLeft: `${item().depth * 16}px` }}>
          {item().kind === "group"
            ? <button on:click={() => { const s = new Set($closed); const id = (item() as any).id; s.has(id) ? s.delete(id) : s.add(id); $closed = s; }}>
                {(item() as any).value}: {(item() as any).aggregates.payroll}
              </button>
            : (item() as any).row.name}
        </li>
      )}
    </For>
  </ul>
);
```

## Sık yapılan hatalar

- Grupları sıralamasını beklemek: ilk görülme sırasını korur.
- `collapsed` kümesini yerinde değiştirmek: listenin yeniden hesaplanması için yenisiyle değiştir (`$closed = new Set(...)`).
- Başlığın `rows` alanını yalnızca doğrudan çocukları sanmak: altındaki tüm satırları tutar.
