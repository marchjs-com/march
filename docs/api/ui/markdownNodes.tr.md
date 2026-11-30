`markdownNodes(source, options)`, Markdown metnini gerçek DOM öğelerine (bir `<h1>`, `<p>`, `<ul>`, `<pre>`… listesi)
çevirir; hiçbir aşamada HTML metni üretmez. `innerHTML`'den hiçbir şey geçmediği için kullanıcı metni betik ya da
işaretleme enjekte edemez: kaynaktaki HTML düz metin olarak gösterilir, bağlantılar `isSafeLink`'ten geçer, görseller
`https` olmalıdır. `Markdown` bileşeninin motorudur; öğeleri değer olarak istediğinde kendin çağırırsın.

## Ne zaman kullanılır

- Sayfada Markdown göstermek: bu fonksiyonu saran ve içeriğe biçimli bir kap veren **Markdown** bileşeni
  (`<Markdown source={text} />`); önce onu kullan.
- Düğümleri kendi öğene koymak, ölçmek ya da March bileşeni olmayan bir yere eklemek için: `markdownNodes`.
- Güvenilir HTML ya da tam CommonMark (tablolar, dipnotlar) çizmek: bu küçük, güvenli bir alt kümedir;
  onun için ayrı bir çizici kullan.

## Nasıl çalışır

Metni satır satır okur (Windows satır sonları düzeltilir) ve şu öncelikle kurar:

- çitli kod blokları ` ``` lang ` → `<pre><code class="language-lang">`;
- `#`'den `######`'e başlıklar, yatay çizgiler (`---`, `***`, `___`), alıntılar (`>`, özyinelemeli çizilir);
- madde listeleri (`-`, `*`, `+`) ve numaralı listeler (`1.` ya da `1)`; başka bir sayıdan başlayan listeye `start`
  verilir), görev öğeleri (`- [x] done` bir etiketin içinde devre dışı onay kutusu alır);
- paragraflar: art arda satırlar boşlukla birleşir; sonda iki boşluk ya da ters bölü satır sonu yapar.

Metnin içinde `` `code` ``, `**bold**` / `__bold__`, `*italic*` / `_italic_`, `~~strike~~`, `[metin](url)`,
`<https://…>`, `![alt](https://…)`, ters bölü kaçışları ve `[@Deniz](mention:u1)` anmalarını
(`<span class="m-mention" data-mention="u1">` olur) tanır.

Güvenlik kuralları: `<script>` ya da kaynaktaki herhangi bir HTML metindir. Adresi `isSafeLink`'ten geçmeyen bağlantı
bağlantı değil düz metin olarak çizilir. Bağlantılar `rel="noopener noreferrer nofollow"` alır; görseller tembel
yüklenir ve yalnız `https://` olanlar çizilir (aksi halde alt metin gösterilir).

## Parametreler

- `source` — Markdown; her şey metne çevrilir (`null` boştur).
- `options.images` — `https` görsellerini çiz (varsayılan `true`).
- `options.newTab` — `http(s)` bağlantılarını yeni sekmede aç (varsayılan `true`).
- `options.headingOffset` — başlık düzeylerine eklenir, en çok `h6`: `1` verirsen `#` bir `<h2>` olur; sayfada zaten
  `<h1>` varsa işe yarar.

## Dönüş değeri

Bir `Element[]`: blok öğeleri, sırayla. Boş metin için boş dizi.

## Örnek

```tsx
import { markdownNodes } from "march/ui";

function Release(props: { notes: string }) {
  // the notes are written by users: no HTML gets through, links are checked
  const body = () => markdownNodes(props.notes, { headingOffset: 1, newTab: false });
  return <article class="release">
    <h1>Release notes</h1>
    {body()}
  </article>;
}
```

## Sık yapılan hatalar

- Markdown içindeki ham HTML'in çalışmasını beklemek: bilerek düz metin olarak gösterilir.
- Tablo yazmak: tablolar metin kalır. Listeler iç içe geçer: bir öğenin altına girintilenmiş liste (en az iki boşluk,
  madde işaretli ya da numaralı, her derinlikte) o öğenin kendi listesi olur.
- Bir kez çağırıp aynı öğeleri iki yere eklemek: bir öğe tek yerde durabilir. Yeniden çağır ya da `source`
  değişince güncellenen `<Markdown>`'ı kullan.
