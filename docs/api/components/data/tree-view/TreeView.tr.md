`TreeView`, büyük hiyerarşiler için bir ağaçtır: dosya gezgini, organizasyon şeması, kategori tarayıcısı, proje taslağı.
DOM'da yalnızca görünen satırlar bulunur; bu yüzden binlerce açık düğüm bile akıcı kalır. Klasörler çocuklarını ilk
açıldıklarında getirebilir, kullanıcı bir ya da birçok düğüm seçebilir, düğümleri sürükleyerek sıralayabilir ya da
taşıyabilir (başka bir düğümün önüne, arkasına ya da içine) ve bir arama kutusu, her eşleşmeye giden yolu açık tutup eşleşen
metni vurgulayarak ağacı süzebilir. Ağaç klavye modelinin tamamını izler; yani fare olmadan da kullanılır.

## Ne zaman kullanılır

- Büyük ya da dinamik ağaç: tembel (lazy) klasörler, seçim, sürükle bırak, arama: **TreeView**.
- Kısa, statik ağaç (birkaç düzine düğüm, kenar çubuğu taslağı): daha hafif **Tree**.
- Gruplanabilen satır ve sütunlu veri: **DataGrid**.
- Boyutuyla çizilen bütünün parçaları: **Treemap** ya da **SunburstChart**.

## Nasıl çalışır

`TreeView` bir kez çalışır ve düğümlerin kendi kopyasını tutar. `nodes`'u sinyal ya da getter olarak verirsen
(`nodes={$files}`) kopya onu izler; verinin sahibi olmak da böyle olur. Kullanıcı düğüm taşıyınca ağaç önce kendi kopyasını
değiştirir (taşımayı zaten gösterir), sonra `onMove`'u çağırır. Sanal pencere yalnızca görünen satırları çizer: her biri
`rowHeight` px (varsayılan 32), `height` px'lik (varsayılan 360) bir kaydırma alanı içinde ya da `height="fill"` ile kutusunun
yüksekliğinde (sabit boyutlu bir panelde kullan).

- **Düğümler.** `{ id, label, icon?, meta?, children?, lazy?, disabled?, data? }`. `id` bütün ağaçta benzersiz olmalıdır.
  `meta` boyut ya da sayı gibi sondaki metindir. `children` bir klasör yapar; hiçbiri yoksa ve `lazy` değilse düğüm
  yapraktır. Kendi `icon`'u olmayan düğümler klasör ya da dosya ikonu alır (`icons={false}` kapatır).
- **Tembel çocuklar.** `lazy: true` olan düğümün henüz çocuğu yoktur. İlk açıldığında `load(node)` çağrılır; çocukların
  promise'ini döndürür ve çocuklar saklanır. Beklerken satırda bir gösterge dönen; promise reddedilirse satırda "Retry"
  düğmesi çıkar (metni `labels.retry`).
- **Açma.** `expanded` başlangıçta açık kimlikleri listeler (aralarındaki tembel klasör hemen yüklenir). `onExpand(id, open)`
  her değişikliği bildirir. Ok `chevron={(node, open) => …}` ile değiştirilir ya da `chevron={false}` ile kaldırılır (çift
  tıklama ve klavye satırı yine açar).
- **Seçim.** `selection` `"single"` (varsayılan), `"multiple"` ya da `"none"`'dır ve sinyal olabilir: daraltmak seçimi hemen
  kırpar. `selected` başta seçili kimlikleri verir; `onSelect(ids, nodes)` her değişiklikte çalışır. Yaprakta Enter ya da çift
  tıklama `onActivate(node)` çağırır.
- **Arama.** `search` bir metindir (genelde sinyal): yalnızca eşleşen düğümler ve üst düğümleri gösterilir, üstler açılır,
  eşleşen metin vurgulanır. Yalnızca yüklenmiş düğümlerde aranır. Eşleşme yoksa ağaç `labels.noMatch(query)` gösterir.
- **Sürükle bırak.** `draggable` ile (varsayılan `false`) satırlar sürüklenebilir; hayalet ilk etiketi ve bir sayıyı gösterir
  (`ghost(nodes)` değiştirir). Hedef bir düğümün önüne, arkasına ya da içine bırakılabilir; ağaç kenarlarında kayar ve
  üstünde durduğun klasörü açar. `canDrop(ids, target, position)` bırakmayı reddedebilir (düğüm kendi içine bırakılamaz).
  `onMove(ids, targetId, position)` taşımadan sonra çağrılır. Klavyeden Alt+↑ ve Alt+↓ düğümü kardeşleri arasında taşır.
- **Dışarıdan yönetim.** `api`, `{ reveal(id), expand(ids), collapseAll(), expanded(), select(ids), focus() }` ile bir kez
  çağrılır; `reveal` bir düğümün üstündeki klasörleri açar, imleci ona taşır ve görünüme kaydırır (bir editörün "gezginde
  göster" komutu).
- **Metinler ve görünüm.** `labels` `{ loading(label), retry, empty, noMatch(query) }`'dir, `empty` `true`, `false` ya da kendi
  düğümündür, `animate={false}` açılma, yerine konma ve hayalet animasyonlarını kapatır, `m:color` bütün ağacı renklendirir.

## Prop'lar

- `nodes` — düğüm dizisi, sinyali ya da getter'ı. **Zorunlu.**
- `load` — `lazy` düğümlerin çocuklarını yükler.
- `selection`, `selected`, `onSelect`, `onActivate` — seçim ve etkinleştirme.
- `expanded`, `onExpand`, `chevron`, `icons` — açma ve satır görünümü.
- `search` — süzülecek metin.
- `draggable`, `canDrop`, `onMove`, `ghost` — sürükle bırak.
- `height` (px ya da `"fill"`, varsayılan 360), `rowHeight` (varsayılan 32), `api`, `empty`, `labels`, `animate`, `label`
  (erişilebilir ad, varsayılan "Tree"), `class`.

## Örnek

```tsx
import { TreeView, type TreeViewNode } from "march/components/data/tree-view";

function Explorer(props: { roots: TreeViewNode[]; listDir: (id: string) => Promise<TreeViewNode[]>; open: (id: string) => void }) {
  let $query = "";
  let $selected: string[] = [];
  return <section class="explorer">
    <input type="search" placeholder="Dosyalarda ara" bind:value={$query} />
    {/* folders marked lazy fetch their children the first time they open */}
    <TreeView nodes={props.roots} selection="multiple" search={$query} draggable height={400}
      load={(node) => props.listDir(node.id)}
      onSelect={(ids) => { $selected = ids; }}
      onActivate={(node) => props.open(node.id)}
      onMove={(ids, target, position) => console.log(`moved ${ids.length} node(s) ${position} ${target}`)} />
    <p>{$selected.length} seçili</p>
  </section>;
}
```

## Erişilebilirlik ve klavye

Ağaç `role="tree"`'dir (çoklu seçime izin veriyorsa `aria-multiselectable`) ve satırlar `aria-level`, `aria-setsize`,
`aria-posinset`, `aria-expanded`, `aria-selected` ve yüklenirken `aria-busy` taşıyan `treeitem`'lardır. Ağaç tek bir Tab
durağıdır; imlecin olduğu satır `aria-activedescendant` ile duyurulur. Tuşlar: ↑ ↓ Home End PageUp PageDown gezer; → klasörü
açar ya da ilk çocuğa gider; ← kapatır ya da üst düğüme gider (sağdan sola dillerde ters); Enter seçer ve klasörü açar ya da
yaprağı etkinleştirir; Space seçer (çoklu kipte açıp kapatır); Shift+oklar seçimi genişletir; Ctrl+A hepsini seçer; `*`
kardeşleri açar; yazmak eşleşen etikete atlar; Alt+↑ ve Alt+↓ düğümü taşır. Hareket, hareket motoruna bağlıdır; azaltılmış
hareket tercihi geçerlidir.

## Sık yapılan hatalar

- Yinelenen `id` vermek: kimlikler seçim, açma ve taşıma için düğümü tanımlar; bütün ağaçta benzersiz olmalıdır.
- `load` vermeden düğümü `lazy` işaretlemek: bir şey getiremez ve boş kalır.
- Aramanın yüklenmemiş düğümleri bulmasını beklemek: yalnızca yüklenmiş düğümler aranır; önce klasörleri yükle ya da `expand` et.
- Düğüm dizisini değiştirmek: ağaç fark etsin diye diziyi yenisiyle değiştir (`$files = [...]`).
- Henüz yüklenmemiş tembel bir klasöre bırakmak: taşıma yüklemeyi bekler; istemiyorsan `canDrop` ile reddet.
- On statik öğe için kullanmak: o iş `Tree`'nindir; sanal pencere boşuna sabit yükseklik ve ağırlık ekler.
