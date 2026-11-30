`BranchingStory`, seçimlerle ilerleyen bir hikâyedir. Pasajları tanımlarsınız (başlık, gövde ve başka pasajlara götüren
seçimler); okuyucu bir seferde bir pasaj okur, bir seçim yapar ve sayfa sonrakine döner. İzlediği yol, geri sarabileceği
bir iz olarak gösterilir ve bulduğu sonlar sayılır. Bir ürün anlatımını ziyaretçinin yönlendirdiği bir şeye ("Hangisi seni
anlatıyor?"), bir teste ya da kısa bir etkileşimli hikâyeye dönüştürür.

## Ne zaman kullanılır

- Bir sonraki pasajın seçime bağlı olduğu, dallanan bir anlatım ya da hikâye: **BranchingStory**.
- Okuyucu kaydırırken anlatılan doğrusal hikâye: `ScrollStory`.
- Doğrusal bir slayt dizisi: `Presentation`.
- Koşullu adımlı bir form: hikâye değil, bir `Wizard`.

## Nasıl çalışır

Kimliğe göre anahtarlanmış bir nesne olan `passages` ve ilk pasajın kimliği olan `start` verirsiniz. Pasaj
`{ title?, body, media?, choices?, ending?, color? }` biçimindedir. Her seçim `{ label, to, note? }`'dir; `to` başka bir
pasajın kimliğidir.

- **`choices`'ı olmayan** pasaj bir sondur. `ending` adını bir rozette gösterir; seçimler yerine "Start again" düğmesi
  (varsa `action` içeriğinizle birlikte) çıkar.
- **Yol** (`start`'tan başlayarak ziyaret edilen kimlikler) bir sinyalde tutulur. Her seçim bir kimlik ekler; üstteki iz her
  adım için, oraya götüren seçimin etiketiyle bir kırıntı listeler ve bir kırıntıya tıklamak hikâyeyi oraya geri sarar.
- **Bulunan sonlar**, `start`'tan ulaşılabilen tüm sonlara göre sayılır (bkz. `storyEndings`) ve "Endings found: 1 / 3"
  olarak gösterilir. Bir son nasıl ulaşılırsa ulaşılsın, dışarıdan verdiğiniz bir yol dahil, sayılır.
- **Sayfa çevirme.** Bir seçim yapılınca düğmesi atar, diğerleri solar, sonra yeni pasaj içeri döner (`transition`:
  `turn` (varsayılan, 3B sayfa çevirme), `slide`, `fade`, `none` ya da kendi keyframe'lerinizi döndüren bir işlev). Geri
  gitmek diğer taraftan animasyonlanır; sağdan sola yazıda yön aynalanır. Azaltılmış hareket hareketi atlar. Odak yeni
  pasajın başlığına gider.
- **Tuşlar.** `keys` ile (varsayılan true) her seçim numarasını gösterir ve odak hikâyenin içindeyken 1–9 tuşları onu seçer.
- **Eksik pasajlar.** Hiçbir pasajla eşleşmeyen bir `to`, çökmek yerine "eksik" metnini gösterir.
- Sahne en az `minHeight` (varsayılan `20rem`) yüksekliğini korur; farklı uzunluktaki pasajlar sayfayı oynatmaz.

## Prop'lar

- `passages` (zorunlu), `start` (zorunlu) — hikâye.
- `path` — kayıtlı bir konumu geri yüklemek ya da hikâyeyi dışarıdan yönetmek için ziyaret edilen kimlikler (değer ya da
  erişimci). `onChange(path)` her seçim ya da geri sarmadan sonra yeni yolla çağrılır.
- `trail` (varsayılan true) — kırıntı izi. `endings` (varsayılan true) — son sayacı.
- `restart` (varsayılan true) — sondaki "Start again" düğmesi. `action` — yanındaki ek içerik (bir eylem çağrısı).
- `keys`, `minHeight`, `transition`, `label` (varsayılan "Story"), `class`.
- `renderChoice(choice, index)` — seçim düğmesinin içini kendiniz çizin; düğme, tuşu ve hareketi kalır.
- `labels` — hikâyenin yazdığı metinler: `path`, `start`, `endings(found, total)`, `missing`, `end`, `endingPrefix`,
  `restart`; varsayılanlar çevrilmiştir.

## Örnek

```tsx
import { BranchingStory } from "march/landing";
import { Button } from "march/ui";

function Quiz() {
  let $saved: string[] = [];
  return <BranchingStory
    start="intro"
    label="Find your plan"
    onChange={(p) => { $saved = p; }}
    action={<Button href="/pricing">See pricing</Button>}
    passages={{
      intro: {
        title: "How big is your team?",
        body: "Pick the closest one.",
        choices: [
          { label: "Just me", to: "solo", note: "Free forever" },
          { label: "A growing team", to: "team" },
        ],
      },
      solo: { title: "Start free", body: "The free plan covers you.", ending: "The solo path" },
      team: { title: "Go Pro", body: "Pro adds shared projects.", ending: "The team path" },
    }}
  />;
}
```

## Erişilebilirlik ve klavye

Kök, etiketli bir `section`'dır; iz "Your path" adlı bir kırıntı gezinmesidir; seçimler sıralı listede gerçek
düğmelerdir. Her değişiklikten sonra odak yeni pasajın başlığına gider ve ekran okuyucu onu okumaya başlar. Sayı
tuşları ek bir yoldur, tek yol değildir.

## Sık yapılan hatalar

- Normal bir pasaj istediğiniz yerde boş bir `choices` dizisi: seçim yoksa o pasaj bir sondur.
- Yazım hatalı bir `to`: okuyucu "eksik" pasajına düşer. Her `to` değerini `passages` anahtarlarıyla karşılaştırın.
- `path`'e sabit bir dizi verip değişkeniniz değişince hikâyenin hareket etmesini beklemek: sabit değer bir kez okunur;
  hikâyeyi yönetmek için erişimci ya da sinyal verin, okuyucunun nereye gittiğini `onChange` ile öğrenin.
- Çok uzun pasajlar: sayfa zıplamaz ama sahne uzar; her pasajı kısa tutun.
