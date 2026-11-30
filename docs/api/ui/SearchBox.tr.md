`SearchBox` arama alanıdır: bir büyüteç ikonu, girdi, metin yazılınca beliren bir temizle düğmesi ve sonunda isteğe
bağlı bir kısayol ipucu ("/"). Her arama kutusunun küçük sorunlarını çözer: metni bildirmeden önce kişinin yazmaya ara
vermesini bekler (debounce, varsayılan 250 ms), böylece her tuşta sunucuya sorgu atmazsın; Enter hemen arar, Escape
temizler, bir klavye kısayolu onu sayfanın her yerinden odaklar. Altındaki bir sonuç listesini yöneten bir combobox
girdisi de olabilir.

## Ne zaman kullanılır

- Bir listeyi ya da tabloyu süzmek, bir sayfada aramak, komut paleti girdisi: **SearchBox**.
- Bir formun parçası olarak önerilerden değer seçmek: **Combobox** (seçilen değeri tutar; SearchBox yalnız metni).
- Formda düz bir metin alanı: **TextInput** (tarayıcının arama klavyesi için `type="search"`).
- Sonuç gruplarıyla eksiksiz bir arama deneyimi: `keysFrom` kullanan bir **OptionList** ile SearchBox.

## Nasıl çalışır

Bileşen bir kez çalışır ve bir `<input type="search">`'ü saran `role="search"` (bir yer imi bölgesi) olan bir `div`
döndürür.

- Kutu yazılan metni kendi sinyalinde tutar; her tuş vuruşunu hemen gösterir. `onInput(text)` her tuş vuruşunu alır.
  Bağladığın değer ve `onSearch(text)` ise **geciktirilmiş** metni alır: son tuştan `debounce` ms sonra (`0` = hemen).
  Enter ve temizle düğmesi beklemeyi iptal edip hemen gönderir; Enter ayrıca `onEnter`'ı çağırır.
- `value` bir sinyal (iki yönlü yazılır), `bind:value` ya da izlenecek bir değer / erişimci olabilir. Dışarıdan
  değişince girdi yeni metni gösterir.
- Dolu bir kutuda Escape onu temizler (ve tuşu orada durdurur); boş kutuda Escape geçer, çevresindeki bir pencere
  kapanabilir.
- `shortcut`, March'ın tuş yöneticisine bir tuş kaydeder (`true` = "/"); basılınca kutu odaklanır. `shortcutHint`
  başka bir şey demedikçe ipucu bu birleşimi gösterir. Kayıt bileşenle birlikte kaldırılır.
- **Combobox kipi.** `controls` (bir listenin id'si) ile girdi `role="combobox"`, `aria-controls`, `aria-expanded`
  (`expanded`, varsayılan `true`) ve `aria-activedescendant` (`activeDescendant`) alır. Ok tuşları sana `onKeyDown`
  üzerinden gelir; bu, kutunun kendi Escape / Enter işlemlerinden önce çalışır, oradaki `preventDefault()` onları atlar.
- Bileşen kaldırılınca gecikme zamanlayıcısı iptal edilir.

## Prop'lar

- `value` / `bind:value` — metin (sinyal, değer ya da erişimci).
- `onSearch` — `(q) => void`, geciktirilmiş; Enter'da ve temizlemede hemen.
- `onInput` — `(q) => void`, her tuş vuruşu. `onEnter` — Enter'da `(q) => void`.
- `debounce` — ms, varsayılan `250`; `0` her tuşu hemen yazar.
- `placeholder` — varsayılan "Search…". `label` — erişilebilir ad (varsayılan yer tutucu, yoksa "Search").
- `size` — `"md"` (varsayılan) ya da `"sm"`. `variant` — `"field"` (varsayılan) ya da `"plain"` (çerçeve ve halka yok).
- `icon` — `true` (büyüteç), `false` ya da kendi ikonun / düğümün.
- `clear` — `true`, `false` ya da temizle düğmesi için kendi ikonun; `clearLabel` — adı ("Clear search").
- `shortcut` — `true` ("/") ya da bir birleşim (`"mod+k"`); `shortcutHint` — `false` ipucunu gizler, bir metin başka bir
  şey gösterir.
- `inputRef` — girdiyle `(el) => void`; `inputClass` — girdiye ek sınıf; `id` — girdinin id'si.
- `onKeyDown` — girdinin tuşları, kutunun kendi işlemesinden önce.
- `controls`, `activeDescendant`, `expanded` — combobox bağlantısı (yukarıya bak).
- `disabled` — boolean ya da erişimci. `class` — sarmalayıcıya. Renk `m:color`'dan gelir.

## Olaylar

Her tuşta `onInput(q)`, aradan sonra (ya da Enter / temizlemede hemen) `onSearch(q)`, Enter'da `onEnter(q)`, her tuş
için `onKeyDown(e)`.

## Örnek

```tsx
import { SearchBox } from "march/ui";
import { For, If, Else } from "march";

function MemberDirectory(props: { find: (q: string) => Promise<{ id: string; name: string }[]> }) {
  let $q = "";
  let $results: { id: string; name: string }[] = [];
  return <section>
    {/* "/" focuses the box from anywhere; the server is asked 300 ms after typing stops */}
    <SearchBox bind:value={$q} debounce={300} shortcut placeholder="Search members"
      onSearch={async (q) => { $results = q ? await props.find(q) : []; }} />
    <If when={$results.length}>
      <ul><For each={$results} key="id">{(m) => <li>{m().name}</li>}</For></ul>
      <Else><p>{$q ? "No member matches" : "Type a name"}</p></Else>
    </If>
  </section>;
}
```

## Erişilebilirlik ve klavye

Sarmalayıcı bir `search` yer imi bölgesidir; girdinin erişilebilir adı vardır (`label`, yoksa yer tutucu, yoksa
"Search"). Temizle düğmesi kendi adı olan bir IconButton'dır ve odağı girdiye geri koyar. Escape önce dolu kutuyu
temizler, ancak sonra çevredeki pencereye ulaşır. Kısayol ipucu süstür (`aria-hidden`); kısayolun kendisi uygulamanın
diğer tuşlarıyla birlikte listelenir. Combobox olarak girdi `role="combobox"`, `aria-controls`, `aria-expanded` ve
`aria-activedescendant` taşır.

## Sık yapılan hatalar

- `bind:value`'nun her tuşta değişmesini beklemek: geciktirilmiş metni izler; yerel bir listeyi canlı süzmek için
  `debounce={0}` ya da `onInput` kullan.
- `onInput` içinde veri çekmek: her tuşta çalışır; `onSearch` içinde çek.
- Birkaç kutulu bir araç çubuğunda yalnız yer tutucu vermek: her kutunun ayrı adı olsun diye `label` ver.
- Aynı sayfada birkaç kutuya `shortcut` vermek: hepsi aynı tuşu dinler ve yalnız biri odakta kalabilir; her birine
  kendi birleşimini ver.
