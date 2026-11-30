`CodeView`, okunan ve kopyalanan ama düzenlenmeyen kaynak kodu gösterir: belgedeki bir parça, bir sihirbazın ürettiği
yapılandırma, kayıt görüntüleyicideki bir istek gövdesi. Satır numaralı, eş aralıklı bir blok çizer; yaygın web
dilleri için sözdizimi renkleri, dil adını gösteren bir araç çubuğu, satır kaydırma (Wrap) düğmesi ve Kopyala düğmesi
vardır. Kod her zaman metin düğümü olarak eklenir, asla HTML olarak değil; güvenilmeyen kodu göstermek bu yüzden
güvenlidir.

## Ne zaman kullanılır

- Okunup kopyalanacak kod: **CodeView**.
- Kullanıcının düzenlediği kod (imleç, geri alma, tamamlama): **CodeEditor**.
- Cümle içindeki kısa bir parça (`npm run build`, bir prop adı): düz `<code>` öğesi.
- Klavye kısayolu: **Kbd**.

## Nasıl çalışır

`CodeView` bir kez çalışır ve `div.m-code` döndürür. İçinde önce bir `PanelHeader` (`.m-code-bar`) vardır: başta dil
etiketi, sonda araçlar. Ardından odaklanabilen `pre.m-code-pre > code` gelir. Kaynağın her satırı bir
`span.m-code-line` olur; içinde isteğe bağlı satır numarası (`span.m-code-ln`, `aria-hidden`, seçilemez) ve metin
(`span.m-code-text`) bulunur, ardından gerçek bir satır sonu gelir. Böylece seçip kopyalamak düz kodu verir.

- `code` bir sinyal ya da erişimci olabilir: değişince satırlar yeniden ayrıştırılıp çizilir.
- Renklendirme yerleşik ayrıştırıcıyla yapılır (`ui/highlight.ts` içindeki `tokenLines`): js / ts / jsx / tsx, css,
  html, json ve sh (`bash`, `shell`, `console` da). Diğer diller düz gösterilir. Parçalar `span.m-tok-<tür>` olur
  (`kw`, `str`, `num`, `com`, `tag`, `attr`, `fn`, `type`, `punct`, `lit`) ve temanın metne uygun renkleriyle
  boyanır; her temada okunur kalır.
- Kaydırma durumu bileşenin içindedir: `wrap` yalnızca ilk durumu belirler; Wrap düğmesi değiştirir, kök
  `is-wrapped` sınıfını alır (satırlar kırılır, numara sütunu hizalı kalır).
- Kaydırma alanı en fazla `70vh` yüksekliktedir ve iki yönde kayar.
- Kopyalama **CopyButton** ile yapılır; çizilen metni değil o anki `code` değerini kopyalar ve "Kopyalandı" duyurur.

## Prop'lar

- `code` — kaynak (zorunlu). Dizgi, `null` / `undefined` (boş) ya da erişimci. Windows satır sonları düzeltilir.
- `lang` — dil: araç çubuğunda gösterilir ve renkler için kullanılır.
- `highlight` — renkler. Varsayılan: `lang` bilinen bir dilse açık; `false` o durumda bile düz metin gösterir.
- `lineNumbers` — varsayılan `true`.
- `wrap` — başlangıçta satır kaydırma, varsayılan `false`. Canlı değildir.
- `copy` — Kopyala düğmesi, varsayılan `true`.
- `copyLabel` — düğmenin metni (varsayılan "Copy", çevrilir). Dizgi ya da erişimci.
- `wrapButton` — Wrap düğmesi, varsayılan `true`.
- `wrapLabel` — düğmenin metni (varsayılan "Wrap", çevrilir). Dizgi ya da erişimci.
- `buttons` — `"text"` (varsayılan) ya da `"icon"`: metni ipucu ve erişilebilir adı olan yalnız simgeli düğmeler.
- `langLabel` — araç çubuğunda dil yerine görünen: kendi metnin ya da düğümün (bir dosya adı: `"Counter.tsx"`) ya da
  gizlemek için `false`. Varsayılan: `lang`. Gizlemek renkleri kapatmaz.
- `tools` — Wrap'tan sonra eklenen denetimler ("Çalıştır" düğmesi, dosyaya bağlantı).
- `toolbar` — `false` araç çubuğunun tamamını kaldırır, yalnız kod kalır.
- `label` — kaydırma alanının erişilebilir adı (varsayılan "Code"). Dizgi ya da erişimci.
- `class` — köke eklenen sınıflar.

## Örnek

```tsx
import { CodeView, Button } from "march/ui";

function InstallSteps(props: { token: string }) {
  let $pkg = "npm";
  // the command follows the chosen package manager
  const $cmd = $pkg === "npm" ? `npm install` : `pnpm install`;
  return <section>
    <Button size="sm" pressed={$pkg === "pnpm"} on:click={() => { $pkg = $pkg === "npm" ? "pnpm" : "npm"; }}>
      Use pnpm
    </Button>
    {/* a live value: redrawn when $cmd changes; no line numbers for a one-liner */}
    <CodeView code={$cmd} lang="sh" lineNumbers={false} toolbar={false} />
    {/* a file with its name in the toolbar and compact icon buttons */}
    <CodeView code={`export const token = "${props.token}";`} lang="ts" langLabel="config.ts" buttons="icon"
      label="Generated config" />
  </section>;
}
```

## Erişilebilirlik ve klavye

`pre` öğesi `tabindex="0"` ve bir `aria-label` (`label`) taşır; klavye kullanıcısı ona odaklanıp ok tuşlarıyla
kaydırabilir. Satır numaraları `aria-hidden` ve `user-select: none` durumundadır: ekran okuyucu ve kopyalama yalnızca
kodu alır. Wrap düğmesi `aria-pressed` taşıyan bir aç/kapa düğmesidir; `buttons="icon"` ile iki düğme de metnini
erişilebilir ad ve ipucu olarak korur. Renkler, açık ve koyu temalarda yeterli karşıtlığı olan tema metin
belirteçlerinden gelir.

## Sık yapılan hatalar

- Renk için HTML vermek (`code={highlightedHtml}`): metin olarak görünür. Ham kaynağı ve `lang` değerini ver.
- `wrap={$wrap}` ile sinyali izlemeye devam etmesini beklemek: yalnız ilk durumu belirler; sonra düğme yönetir.
- Yanına kopyala düğmesi koyduğun kendi `<pre>`'ini yazmak: numaraları, kopyalamayı, kaydırmayı ve odağı CodeView
  zaten yapar.
- Cümle içindeki tek bir kelime için CodeView: `<code>` kullan; CodeView bir bloktur.
