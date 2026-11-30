`CheckMark`, karşılaştırma tablolarında, plan özellik listelerinde ve kontrol listelerinde gördüğün küçük evet / hayır
/ kısmen işaretidir: evet için ✓, hayır için ✕, kısmen için –. Her işaret, ekran okuyucunun söylemesi gereken kelimeyi
de taşır ("Yes", "No", "Partly"); böylece anlam yalnızca şekle ya da renge kalmaz. Kelime varsayılan olarak görsel
olarak gizlidir, `text` ile işaretin yanında gösterilebilir. Renk değeri izler (temanın success, danger ve warn
belirteçlerinden yeşil, kırmızı, kehribar) ve değer değişince glif birinden diğerine canlandırılarak geçebilir.

## Ne zaman kullanılır

- Bir tablo hücresinde ya da listede salt okunur evet / hayır / kısmen yanıtı: **CheckMark**.
- Kullanıcının açıp kapatabildiği bir şey: **Checkbox** ya da **Toggle** (`march/forms`). CheckMark etkileşimli
  değildir.
- Renkli bir noktayla gösterilen durum (çevrim içi, canlı, kaydedilmedi): **StatusDot**.
- Zemini olan bir kelime ("Dahil", "Beta"): **Badge**.
- Bir sihirbazdaki ya da zaman çizelgesindeki adımın tamamlandı işareti: çevresindeki öğenin rengini ve yazı boyutunu
  alan `variant="bare"` ile CheckMark.

## Nasıl çalışır

`CheckMark` bir kez çalışır ve bir `<span class="m-checkmark">` döndürür. İçinde bir glif tutucu (`.m-checkmark-icon`,
her zaman `aria-hidden`) ve etiket kapatılmadıkça kelimeyi taşıyan bir span vardır.

- `value`, `labels`, `label`, `text`, `variant` ve `size` sinyal ya da erişimci olabilir; sınıflar, glif ve kelime
  onları izler. Kök, rengi belirleyen `is-yes`, `is-no` ya da `is-partial` sınıfını taşır.
- `false` ve `"partial"` dışındaki her `value` evet sayılır; değer verilmemiş `<CheckMark />` ✓ gösterir.
- Kelime şu sırayla seçilir: `label` (geçerli değer için), sonra `labels[yes|no|partial]`, sonra çevrilmiş "Yes" /
  "No" / "Partly". `label={false}` kelimeyi kaldırır ve bütün işarete `aria-hidden="true"` yazar.
- Değer değişince glif yeniden çizilir. `motion` yoksa hemen değiştirilir. `motion` varsa eski glif `is-leaving` alır
  ve yeni glif aynı ızgara hücresine gelirken bir süre kalır. Hareket motoru (ve `"draw"` için çizgi yardımcısı) ilk
  geçiş oynarken yüklenir; hiç değişmeyen bir işaret fazladan bir şey yüklemez. Azaltılmış hareket tercihinde glif
  hemen değişir.
- Tanımadığı öznitelikler (`id`, `title`, `data-*`) kök span'e geçer.

## Prop'lar

- `value` — `true` (✓, varsayılan), `false` (✕) ya da `"partial"` (–). Değer ya da erişimci.
- `labels` — `{ yes, no, partial }`: her değer için kendi kelimelerin ("Dahil" / "Dahil değil"). Verilmeyen anahtar
  varsayılanı korur.
- `label` — geçerli değerin kelimesi; `labels`'tan önce gelir. `false`: kelime yok, işaret süs amaçlıdır.
- `text` — `true` kelimeyi işaretin yanında (küçük yazıyla) gösterir; varsayılan `false` onu yalnızca ekran
  okuyuculara bırakır.
- `icons` — `{ yes, no, partial }`: her değer için kendi glifin: `march/icons`'tan bir ikon nesnesi, metin (bir emoji)
  ya da bir düğüm. Bir değer için `false` o değerde glif çizmez.
- `variant` — `"plain"` (varsayılan): değerin renginde yalnız glif. `"soft"`: renkli bir disk üstünde glif. `"solid"`:
  dolu bir disk üstünde glif. `"bare"`: üst öğesinin renginde ve yazı boyutunda yalnız glif.
- `size` — `"sm"` (14px glif), `"md"` (16px, varsayılan) ya da `"lg"` (20px). Diskler glifin çevresine boşluk ekler.
- `motion` — değer değişince geçiş: `"flip"` (glifler birbirine döner), `"fade"` (çapraz solma), `"pop"` (yenisi yay
  etkisiyle belirir), `"draw"` (yeni glifin çizgileri çizilir; çizgisi olmayan glif solarak gelir) ya da kendi
  fonksiyonun `(next, prev, { from, to }) => …`: `next` gelen glif, `prev` giden glif; döndürdüğün söz (promise)
  sonuçlanınca kaldırılır. `"none"` / `false` / boş: geçiş yok.
- `class` — köke eklenen sınıflar.
- `m:color` (ortak prop) — yeşil / kırmızı / kehribar yerine her değer için tek bir tema rengi.

## Örnek

```tsx
import { CheckMark, Button } from "march/ui";

const plans = [
  { name: "Free", sso: false, api: "partial", support: true },
  { name: "Team", sso: true, api: true, support: true },
];

function PlanTable() {
  let $autosave = false;
  return <div>
    <table>
      <thead><tr><th>Plan</th><th>SSO</th><th>API</th><th>Support</th></tr></thead>
      <tbody>
        <For each={plans} key="name">{(p) =>
          <tr>
            <td>{p().name}</td>
            {/* screen readers hear "Not included" instead of "No" */}
            <td><CheckMark value={p().sso} labels={{ no: "Not included" }} /></td>
            <td><CheckMark value={p().api} labels={{ partial: "Read-only API" }} /></td>
            <td><CheckMark value={p().support} variant="soft" /></td>
          </tr>}
        </For>
      </tbody>
    </table>
    {/* the word is visible here, and the glyph flips when the signal changes */}
    <Button variant="ghost" on:click={() => { $autosave = !$autosave; }}>
      <CheckMark value={$autosave} text motion="flip" labels={{ yes: "Autosave on", no: "Autosave off" }} />
    </Button>
  </div>;
}
```

## Erişilebilirlik ve klavye

Glif her zaman yardımcı teknolojiden gizlidir; okunan kelimedir, böylece anlam hiçbir zaman yalnızca renk ya da şekil
olmaz. Kelimeyi sütuna uydurmak için `labels` kullan (özellik tablosunda "Dahil", "Evet"ten daha iyi okunur).
`label={false}` bütün işareti gizler: yalnızca hemen yanındaki metin aynı şeyi zaten söylüyorsa kullan. İşaret
odaklanamaz ve klavye davranışı yoktur; basılması gerekiyorsa gerçek bir denetimin içine koy.

## Sık yapılan hatalar

- CheckMark'ı onay kutusu gibi kullanmak: tıklamaya ya da tuşa tepki vermez. Girdi için Checkbox ya da Toggle kullan.
- `color="primary"` yazmak: CheckMark'ın `color` prop'u yoktur ve bunu yok sayar. `m:color="primary"` kullan.
- Bir tablo hücresinde kelimeyi `label={false}` ile gizlemek: hücre o zaman boş okunur. Kelimeyi koru ya da `labels`
  ile değiştir.
- `value="no"` ya da `value={0}` vermek: yalnızca `false` hayır, yalnızca `"partial"` kısmen demektir; geri kalan her
  şey evettir.
