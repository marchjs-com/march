`MadeWithMarch`, küçük bir teşekkür satırı çizer: "MarchJS ve 💗 ile geliştirildi"; "MarchJS" projeye giden bir
bağlantıdır. Tamamen isteğe bağlıdır: March MIT lisanslıdır ve hiçbir şey bu satırı zorunlu kılmaz. Teşekkür etmek
istersen alt bilgine ya da "Hakkında" sayfana koy; çeviri, sözcük sırası, tema renkleri ve sağdan sola düzeni bileşen
halleder, satır her uygulamaya uyar.

## Ne zaman kullanılır

- Kendi alt bilgin ya da hakkında sayfan için bir teşekkür: **MadeWithMarch**.
- Aynı satırın bir `Layout` tarafından kendiliğinden yerleştirilmesi (alt bilgi varsa oraya, yoksa bir köşede küçük bir
  satır olarak): Layout'un bu bileşeni senin için yükleyen `credit` özelliği.
- Görünür bir şey yerine derlenmiş HTML'de bir yorum: `march.config.js` içinde `credit: true`, derlenmiş `index.html`'e
  `<!-- Built with MarchJS -->` ekler.

## Nasıl çalışır

`MadeWithMarch` bir kez çalışır ve `<p class="m-madewith m-madewith-<variant>">` döndürür. Cümle, iki yer tutuculu
**tek bir çevrilebilir iletidir**: `Developed with {0} and {1}` (kalp kapalıysa `Developed with {0}`). Bileşen iletiyi
çevirir, sonra bağlantıyı `{0}`'ın, kalbi `{1}`'in yerine koyar. Bütün cümle tek ileti olduğundan her dil kendi sözcük
sırasını korur: Türkçede "MarchJS ve 💗 ile geliştirildi" okunur. Tam cümlenin ve kalbin adının ("Love") kendi Türkçe
metinleri vardır; Türkçe için senin bir dil paketi vermen gerekmez. Başka bir cümle gerekiyorsa `text` iki parçayı sana
verir, onları sen dizersin.

- Bağlantı, `href`'e (varsayılan `MARCH_URL`; konsol afişinin de kullandığı, `src/brand.js` içindeki tek sabit) giden
  bir `<a class="m-madewith-link">`'tir. `rel="noopener"` ile yeni sekmede açılır.
- Kalp, erişilebilir adı olan (varsayılan "Love", çevrilir) bir `<span role="img">`'dir; ekran okuyucu emoji adını
  okumak yerine "sevgi" der.
- Bütün renkler tema belirteçleridir (soluk metin, bağlantı için ana renk); koyu temalar ek bir şey istemez.

## Prop'lar

- `variant` — `"text"` (varsayılan: ikincil yazı renginde düz satır), `"badge"` (kenarlıklı, yüzey zeminli satır içi
  hap), `"small"` (çok küçük, soluk metin, altı çizili bağlantı; sayfanın son satırı için). Reaktif.
- `heart` — `true` / boş: 💗. `false`: kalp yok, cümle bağlantıda biter. Bir metin ya da düğüm emojinin yerini alır
  (`heart="☕"`).
- `heartLabel` — kalbin erişilebilir adı (metin ya da erişimci). Varsayılan "Love" (çevrilir). Kendi işaretinle
  değiştir ("Kahve").
- `link` — bağlantının metni ya da düğümü. Varsayılan "MarchJS".
- `href` — bağlantının adresi. Varsayılan `MARCH_URL`.
- `text` — `(link, heart) => içerik`: kendi cümlen. `link` bağlantı elementi, `heart` kalp elementi ya da
  `heart={false}` iken `null`.
- `class` — paragrafa eklenen sınıflar.

## Örnek

```tsx
import { MadeWithMarch } from "march/ui";

function SiteFooter(props: { year: number }) {
  return <footer class="site-footer">
    <p>© {props.year} Acme Ltd.</p>
    {/* the default sentence, translated with the app's language */}
    <MadeWithMarch variant="small" />
  </footer>;
}

// a badge with your own mark
const AboutCredit = () => <MadeWithMarch variant="badge" heart="☕" heartLabel="Coffee" />;

// your own sentence around the two parts
const Custom = () => <MadeWithMarch link="March UI" text={(link, heart) => <>Built on {link} with {heart}</>} />;
```

## Erişilebilirlik ve klavye

Bağlantı olağan bir bağlantıdır: Tab ile ulaşılır, Enter ile izlenir, klavye odağında odak çizgisi görünür. Kalp
`role="img"` ve `aria-label` taşır. Boşluklar mantıksal özelliklerle yazılır; satır sağdan sola sayfalarda doğru okunur.
Bağlantı yeni sekme açar; sitenin üslubu gerektiriyorsa bunu kendi metninde söyle.

## Sık yapılan hatalar

- Çevrilmiş parçaları kendin birleştirmek ("Developed with" + bağlantı + "and" + kalp): başka dillerde sözcük sırası
  bozulur. `text`'i yalnızca cümle değişmek zorundaysa kullan ve cümleyi bütün olarak çevir.
- `heart`'ı başka bir işarete (`heart="☕"`) çevirip `heartLabel` vermemek: ekran okuyucu yine "Love" der.
- `credit` özelliği açık bir `Layout` içinde ayrıca çizmek: satır iki kez görünür.
