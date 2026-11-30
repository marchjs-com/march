`marchLanguagePlugin({ catalog })`, bir `AppUI`'ın kod düzenleyicisine **March'ın neler dışa aktardığını** derleyici
olmadan öğretir. Bileşen ve fonksiyon adlarını önerir, import satırını senin yerine yazar, `from "..."` içinde alt yolları
tamamlar ve her dışa aktarımın türünü ve tek satırlık özetini gösterir. `codeEditorPlugin`'in ilk sorduğu `"language"`
servisini sağlar.

## Ne zaman kullanılır

- IDE'n ya da oyun alanın March kodu yazdırıyorsa ve `typeScriptPlugin` yüklü olmasa bile March'ı bilen tamamlama
  istiyorsan (çok daha hafiftir: yalnızca bir ad listesi).
- `typeScriptPlugin` ile birlikte: bu eklenti March'ın adlarını ve import'larını önce yanıtlar, TypeScript gerisini
  doldurur (noktadan sonraki üyeler, DOM API'si, yerel değişkenler).

## Nasıl çalışır

Eklentinin kimliği `march.language`'dır. Bir **katalog** ister: API başvurusu dizininin biçimi
`{ subpaths: [{ subpath: "march/ui", items: [[ad, tür, özet?], ...] }] }`. Nesnenin kendisini ya da onu döndüren bir
fonksiyonu (ya da promise) ver: bir kez alınır, eklenti etkinleşir etkinleşmez başlatılır ki ilk öneri beklemesin, sonra
saklanır.

Öneriler imlecin yerine göre değişir:

- `from "` (ya da `'`) sonrasında: alt yollar, dışa aktarım sayılarıyla. Birini seçmek gerekirse tırnağı kapatır.
- `import { Bu|` içinde: o satırda `from`'dan sonra yazılan alt yolun adları; yoksa her dışa aktarım.
- `import Bu|` sonrasında: her dışa aktarım; birini seçmek **tüm import'u** yazar (`{ Button } from "march/ui"`).
- JSX'te `<` sonrasında: yalnızca bileşenler. Henüz import edilmemiş bileşen `+ import` gösterir; seçmek import'unu da
  dosyanın başına ekler.
- Başka yerlerde (en az bir harften sonra ya da Ctrl+Boşluk ile): önce bu dosyanın zaten import ettiği March adları, sonra
  `+ import` ile diğer her dışa aktarım.

Her satırın bir tanım kartı vardır (tür, `import { X } from "alt-yol"`, özet). `_` ile başlayan adlar gizlenir. Birkaç alt
yolda bulunan bir dışa aktarım bir kez, şu sıradaki ilkinden listelenir: `march`, `march/ui`, sonra kısa yollar uzunlardan
önce. En çok `limit` satır döner.

Eklenti düzenleyiciyle yalnızca `"language"` servisi (`complete(path, ctx)`) üzerinden konuşur; panel ya da komut eklemez.

## Seçenekler

- `catalog` (zorunlu): bir `MarchCatalog` ya da `() => MarchCatalog | Promise<MarchCatalog>`.
- `limit` (varsayılan `60`): bir listenin döndürdüğü en çok satır.

## Örnek

```tsx
import { AppUI, codeEditorPlugin, marchLanguagePlugin } from "march/ui";

// The catalog is the same JSON the API reference page uses.
function Playground() {
  return <AppUI panels={[{ id: "app", title: "app.tsx",
      file: { path: "app.tsx", text: () => "import { } from \"march/ui\";\n" } }]}
    plugins={[
      marchLanguagePlugin({ catalog: () => fetch("/data/api/index.json").then((r) => r.json()), limit: 40 }),
      codeEditorPlugin(),
    ]} />;
}
```

## Sık yapılan hatalar

- Katalog alımı başarısız olursa March önerileri boş kalır ve bir şey gösterilmez; hata yutulur. Adresi ve ağ sekmesini
  kontrol et.
- `{ subpaths: [...] }` biçiminde olmayan bir nesne vermek: öğeler nesne değil `[ad, tür, özet]` dizileri olarak okunur.
- Kendi projenin dosyaları için öneri beklemek: eklenti yalnızca verdiğin kataloğu bilir.
