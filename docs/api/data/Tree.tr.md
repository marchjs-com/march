`Tree`, küçük bir hiyerarşiyi açılıp kapanan iç içe satırlar olarak gösterir: bir projenin klasörleri, bir ayarlar
sayfasının bölümleri, bir kılavuzun bölümleri. Her düğümün bir etiketi vardır; bir ikonu, sonda bir meta metni (boyut,
sayı) ve alt düğümleri olabilir. Bir dala tıklamak onu açar ya da kapatır ve seçer; klavye bir dosya gezgininden
beklenen gibi çalışır (oklar gezer, → açar, ← kapatır). Uzun etiketler "…" ile bitmek yerine kayarak görünür.

## Ne zaman kullanılır

- Hepsi baştan bilinen birkaç düzine ile birkaç yüz düğüm: **Tree**.
- Binlerce düğüm, sonradan yüklenen alt düğümler, sürükle bırak ya da yerinde yeniden adlandırma: **TreeView**
  (sanallaştırılmış, aynı satır görünümü ve tuşlar).
- Yapının kendisini düzenlemek (düğüm ekle, taşı, sil): **TreeEditor**.
- Tek düzeyli bağlantılar: bir dizi **ListRow** ya da bir **NavMenu**.

## Nasıl çalışır

`Tree`, `nodes`'tan iç içe bir `<ul role="tree">` kurar. Her düğüm bir `<li role="treeitem">` olur;
içinde satırı (başında Chevron ve ikon, etiket, sonunda meta olan bir `ListRow`) ve dalsa alt düğümlerini taşıyan bir
`<ul role="group">` bulunur.

- **`nodes` canlıdır.** Değişince (verdiğin sinyale yeni bir dizi ata) satırlar yeniden çizilir. Açık dallar açık kalır,
  çünkü açık durumu düğüm `id`'siyle tutulur; Tab durağı da korunur (Odak'a bak). Diziyi yerinde değiştirmek görülmez;
  yeni dizi ata.
- **Açık durumu** bileşenin içinde tutulur ve `expanded`'dan başlar. Açıp kapamak yalnızca alt grubun `hidden`
  özniteliğini değiştirir ve Chevron'u döndürür; hiçbir şey yeniden kurulmaz.
- **Seçim** senindir: `selected` (değer ya da erişimci) `id`'si eşleşen satırı etkin işaretler
  (`aria-selected="true"`), `onSelect(node)` kullanıcının neyi seçtiğini söyler. Ağaç `selected`'ı kendisi
  değiştirmez.
- **Tıklama**: `toggle="row"` (varsayılan) ile dal satırına tıklamak onu açar / kapatır ve `onSelect`'i çağırır.
  `toggle="chevron"` ile yalnızca ok açar / kapatır, satırın başka yerine tıklamak yalnızca seçer.
- **Odak**, gezici tabindex ile `treeitem`'ın kendisindedir: Tab sırasında tam olarak bir öge bulunur (başta ilki,
  sonra en son odaklanan). Yeni `nodes` yüzünden yapılan yeniden çizim onu kaybettirmez.

## Prop'lar

- `nodes` — ağaç: `{ id, label, icon?, meta?, children? }[]`. `id` tüm ağaçta tekil olmalı. `label` metin ya da düğüm;
  `icon` `march/icons`'tan bir ikon ya da düğüm; `meta` sondaki metin; boş olmayan `children` dizisi olan düğüm daldır.
- `selected` — seçili düğümün kimliği ya da onu veren erişimci / sinyal.
- `onSelect(node)` — kullanıcının etkinleştirdiği düğümle çağrılır (tıklama, Enter ya da Boşluk).
- `expanded` — başta açık olan dalların kimlikleri. Varsayılan hiçbiri. Bir kez okunur.
- `label` — ağacın erişilebilir adı; sinyal ya da fonksiyon olabilir, canlı güncellenir. Varsayılan "Tree" (çevrilir). Gerçek bir ad ver ("Proje dosyaları").
- `chevron` — `true` (varsayılan) dönen Chevron, `false` ok yok ya da `(node, open) => node` kendi işaretin; `open()`
  canlı bir erişimcidir, senin işaretin kendiliğinden dönmez.
- `toggle` — `"row"` (varsayılan) ya da `"chevron"`: tıklamada dalı neyin açıp kapadığı.
- `class` — ağaca eklenen sınıflar.

Etkin satırın rengi vurgu rengini izler; başkası için `m:color` ver.

## Olaylar

`onSelect(node)` tıklamada, Enter'da ve Boşluk'ta çağrılır. `toggle="row"` ile bir dalda aynı tıklama ya da tuş onu
açar ya da kapatır da.

## Örnek

```tsx
import { Tree, type TreeNode } from "march/data";
import { folder, fileText } from "march/icons";

const files: TreeNode[] = [
  { id: "src", label: "src", icon: folder, children: [
    { id: "src/app.tsx", label: "app.tsx", icon: fileText, meta: "4 KB" },
    { id: "src/routes", label: "routes", icon: folder, children: [
      { id: "src/routes/home.tsx", label: "home.tsx", icon: fileText, meta: "2 KB" },
    ] },
  ] },
  { id: "package.json", label: "package.json", icon: fileText, meta: "1 KB" },
];

function Explorer(props: { open: (path: string) => void }) {
  let $file: string | null = "src/app.tsx";
  return <Tree
    label="Proje dosyaları"
    nodes={files}
    expanded={["src"]}
    selected={$file}
    // only files open an editor; folders just expand
    onSelect={(node) => { if (!node.children) { $file = node.id; props.open(node.id); } }}
    toggle="chevron"
  />;
}
```

## Erişilebilirlik ve klavye

`treeitem`'lar, iç içe `group`'lar, `aria-level`, dallarda `aria-expanded` ve her ögede `aria-selected` olan bir
`role="tree"`'dir. Odaklı ögede tuşlar: ↑ ↓ görünen ögeler arasında gezer, Home / End ilkine / sonuncusuna atlar; →
kapalı dalı açar, sonra ilk alt ögesine geçer; ← açık dalı kapatır, sonra üst ögesine geçer (sağdan sola yazında → ile
← yer değiştirir); Enter ya da Boşluk etkinleştirir (seçer; `toggle="row"` ile dalı da açar / kapar). Tab ağaçtan
çıkar ve geri gelince en son odaklanan ögeye döner. Chevron hareket süre belirteçleriyle döner; girinti mantıksal
özellikler kullanır.

## Sık yapılan hatalar

- `nodes` dizisine `push` yapıp güncelleme beklemek: yeni bir dizi ata. Binlerce düğüm ya da tembel yüklenen alt düğümler
  yine TreeView'a aittir.
- Seçimin kendiliğinden kaymasını beklemek: `onSelect` içinde `selected` sinyalini güncelle.
- Aynı kimliği iki dalda kullanmak: açık durumu ve seçim `id`'ye göre tutulur.
- Bir dalı açmak için `expanded`'ı sonradan değiştirmek: yalnızca başlangıç durumudur.
- `selected={$file.peek()}` yazmak: bir kez okunur; etkin satırın onu izlemesi için `$file`'ı ver.
