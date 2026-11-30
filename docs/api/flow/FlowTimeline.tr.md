`FlowTimeline`, bir akış çalıştırmasının kaydını zaman ekseninde çubuklar olarak gösterir: yürütülen her düğüm için, çalışma
sırasıyla bir satır; düğümün numarası, adı, başlangıcı ve süresiyle. Çalıştırma sürerken eksen boyunca bir oynatma imleci
ilerler ve çalışan düğümün çubuğu nefes alır. "Ne ne zaman çalıştı, hangi adım yavaştı?" sorusunu yanıtlar.

## Ne zaman kullanılır

- Bir çalıştırmayı incelemek için tuvalin altında ya da yanında (`FlowControls`, `timeline` prop'uyla gösterir).
- Kullanıcıların düğümlerin sürelerini karşılaştırması ya da başarısız olanı bulması gerektiğinde (çubuğu işaretlenir ve
  hatası satırın erişilebilir adındadır).
- Değer günlüğü değildir: akan veriyi değil, süreleri, durumu ve hataları kaydeder.

## Prop'lar

- `runner` (zorunlu): `createFlowRunner`'dan çalıştırıcı; satırlar onun `timeline()` değeridir.
- `flow`: akış deposu. Verilirse bir satıra tıklamak o düğümü tuvalde odaklar (`flow.view.focusNode`). Verilmezse satırlar
  devre dışıdır.
- `axis`: çentikleri ve oynatma imleciyle zaman ekseni. Varsayılan `true`; `false` kaldırır.
- `empty`: ilk çalıştırmadan önce gösterilen: `true` (varsayılan metin "Run the flow to record its timeline."), `false`
  (hiçbir şey) ya da kendi düğümünüz.
- `motion`: satırlar belirerek gelir ve çalışan çubuk nefes alır. Varsayılan `true`; azaltılmış hareket kapatır.
- `labels`: `region` (bölge adı, varsayılan "Run timeline"), `empty` (ilk çalıştırmadan önceki metin) ve `row(start,
  duration)` (satırın düğüm adından sonra söylediği).
- `class`: köke (`m-flowtl`) eklenen sınıflar.

## Nasıl çalışır

Eksen en az 1,5 sn ya da çalıştırmanın en geç bitişi kadar, artı %8 sürer; böylece kısa bir çalıştırma tüm genişliğe
gerilmez. Çentikler aralığa göre 500 ms, 1 sn, 2 sn ya da 4 snde bir düşer. Her çubuk düğümün `start` anında başlar,
`end` anında biter; hâlâ çalışan düğüm o anki saatte biter. Atlanan düğüm süre yerine "—" ve ince bir çubuk gösterir. Satırın
numara rozeti bittiyse yeşil, hata varsa kırmızı, aksi halde nötrdür. Satırlar düğüm kimliğine göre anahtarlanır.

## Örnek

```tsx
import { createFlow, createFlowRunner, FlowCanvas, FlowControls, FlowTimeline } from "march/flow";

const flow = createFlow({ types, doc });
const runner = createFlowRunner(flow);

<div class="editor">
  <FlowControls runner={runner} flow={flow} />
  <FlowCanvas flow={flow} />
  <FlowTimeline runner={runner} flow={flow} labels={{ region: "Last run" }} />
</div>
```

## Erişilebilirlik ve klavye

`labels.region` ile adlandırılan bir `region`'dur. Her satır, erişilebilir adı düğüm etiketi, başlangıcı ve süresi (varsa
hata metni) olan, düğme benzeri bir liste öğesidir. `flow` verildiğinde satırlara odaklanılabilir; Enter ya da tıklama
tuvali o düğüme götürür. Çubukların kendisi süstür (`aria-hidden`).

## Sık yapılan hatalar

- Hiç çalışmamış akış için satır beklemek: çalıştırıcı ilk düğümünü kaydedene kadar boş metni gösterir.
- `flow` vermeyip tıklamanın neden bir şey yapmadığını merak etmek.
