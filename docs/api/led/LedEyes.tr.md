`LedEyes` bir LED ekranına canlıymış gibi görünen bir çift göz çizer. Gözler kırpar; sola, sağa, yukarı ve aşağı
bakar; şaşırınca büyür, uykuluyken düşer, mutlu yaylara dönüşür, kaşlarını çatar ya da kalp olur. Kendi hallerine
bırakılınca birkaç saniyede bir kırpar ve etrafa bakınırlar; fare işaretçisini de izleyebilirler. 10 satır ya da daha
yüksek bir ekranda altlarına konuşan ağız dahil bir ağız eklenebilir. Bir ürüne yüz kazandırmak için kullan: robot
asistan, durum maskotu, eğlenceli bir boş durum ya da "düşünüyor" göstergesi.

## Ne zaman kullanılır

- Ruh hali uygulamanın durumunu izleyen bir karakter (boşta, dinliyor, düşünüyor, mutlu, hata): **LedEyes**.
- Bir tabelada metin ve emojiler arasında sahnelerden biri olarak gözler: **LedBoard** içinde
  `{ eye: "happy", mouth: "smile" }` sahnesi.
- Düz bir yükleniyor göstergesi: `Spinner`; sabit bir piksel yüz: **PixelSprite** `sprite="smile"`.

## Nasıl çalışır

`LedEyes` bir kez çalışır. Bir yüz birkaç sayıdan ibarettir (bakış x / y, göz kapağı, göz boyu, gözbebeği boyu, kapak
eğimi, mutluluk, aşk); her `expression` bunlar için bir hedef belirler. Hareket motorunun saatinde bakış bir yayla
hareket eder, kırpma ise kısa bir kapak eğrisidir (70 ms'de iner, 120 ms'de kalkar); böylece yeni ifade zıplamak yerine
gözlerin o anki yerinden süzülür. Her adım yüzü yeniden kullanılan tek bir resme çizer; bu resmi bir LedMatrix
gösterir ve yalnız değişen LED'leri boyar.

- `alive` (varsayılan açık): her `blinkEvery` ms'de bir kırpma (en az ile en çok arasında rastgele) ve birkaç saniyede
  bir rastgele yöne kısa bir bakış. Bakınmalar ve işaretçiyi izleme gözleri yalnız ifade nötrken (`"open"` ya da
  `"blink"`) ve `look` verilmemişken hareket ettirir.
- `look` her ifadenin bakışını geçersiz kılar.
- `"blink"`, ifade `"blink"` olduğu anda bir kez kırpar.
- `mouth="talk"` ağzı sürekli açıp kapar (konuşma hareketi `alive={false}` iken de çalışır).
- Ekran dışındayken hiçbir şey çalışmaz; genel hareket hızı ve duraklatma uygulanır. Azaltılmış harekette ya da
  `motion={false}` ile her ifade anında görünür; kırpma, bakınma ve konuşma olmaz.
- İşaretçiyi izleme, `follow` açıkken belgedeki `pointermove` olayını dinler, konumu karede bir kez okur; `follow`
  kapanınca ya da bileşen kaldırılınca dinleyiciyi kaldırır.

## Prop'lar

- `expression` — `"open"` (varsayılan), `"blink"`, `"closed"`, `"look-left"`, `"look-right"`, `"look-up"`,
  `"look-down"`, `"surprised"`, `"sleepy"`, `"happy"`, `"angry"`, `"sad"`, `"love"`.
- `look` — −1 ile 1 arasında `{ x, y }` (sol / yukarıdan sağ / aşağıya): gözbebeklerinin baktığı yer. Değerlerden
  biri verilmeyebilir.
- `mouth` — `"none"` (varsayılan), `"smile"`, `"grin"`, `"flat"`, `"sad"`, `"open"`, `"o"`, `"talk"`. Yalnız ekran en
  az 10 satırsa çizilir.
- `alive` — kendiliğinden kırpar ve bakınır. Varsayılan `true`.
- `follow` — gözler sayfanın herhangi bir yerindeki işaretçiyi izler. Varsayılan kapalı.
- `blinkEvery` — kendiliğinden kırpmalar arasındaki `[en az, en çok]` ms. Varsayılan `[2200, 5600]`.
- `cols` — yatayda LED sayısı (en az 8). Varsayılan 32.
- `rows` — dikeyde LED sayısı (en az 5). Varsayılan 12; ağız verilmişse 16.
- `label` — erişilebilir ad; varsayılan ifadeyi anlatır ("Eyes looking left", "Surprised eyes"; çevrilir).
- `motion` — `false` ya da `"none"`: ifadeler anında uygulanır, kendiliğinden hareket olmaz.
- `class` — köke eklenen sınıflar (kök ayrıca `m-led-eyes` taşır).
- `shape`, `gap`, `roundness`, `bloom`, `ghost`, `scanlines`, `color`, `panel`, `pitch` — LedMatrix'teki gibi LED
  görünümü. Gözler ekranın rengini kullanır: rengi `color` ile seç (`"blue"`, `"brand-pink"`…).

`class` dışındaki her prop düz değer ya da sinyal alır.

## Örnek

```tsx
import { LedEyes } from "march/led";
import { Button } from "march/ui";

function Assistant(props: { ask: (q: string) => Promise<string> }) {
  let $mood: "open" | "look-up" | "happy" | "sad" = "open";
  let $talking = false;
  const run = async () => {
    $mood = "look-up";                                   // thinking: eyes roll up
    try {
      await props.ask("What's new?");
      $mood = "happy"; $talking = true;                  // answering
      setTimeout(() => { $talking = false; $mood = "open"; }, 2500);
    } catch {
      $mood = "sad";
    }
  };
  return <div class="assistant">
    <LedEyes expression={$mood} mouth={$talking ? "talk" : "smile"} follow color="blue" shape="tube" pitch={8}
      label={$mood === "look-up" ? "Assistant is thinking" : "Assistant"} />
    <Button variant="primary" on:click={run}>Ask</Button>
  </div>;
}
```

## Erişilebilirlik ve klavye

Ekran, ifadeye ya da senin `label`'ına göre adlandırılmış bir görseldir (`role="img"`); kendiliğinden kırpma ve
bakınmalar duyurulmaz. Yüzün uygulamanda ne anlama geldiğini söyleyen bir `label` ver ("Asistan düşünüyor"). Klavye
etkileşimi yoktur. Kullanıcının azaltılmış hareket ayarında hareket durur; `alive={false}` yalnız sen değiştirdiğinde
hareket eden bir yüz verir.

## Sık yapılan hatalar

- Yeniden kırpması için `expression="blink"`'i tekrar vermek: değer değişmediği için bir şey olmaz. Arada başka bir
  ifade ver (ya da `"open"` → `"blink"` arasında geçiş yap).
- Kısa ekranda ağız: 10 satırdan azsa çizilmez. `rows`'u varsayılanında bırak ya da 10+ kullan.
- `follow`'un ya da bakınmaların `"happy"` gibi bir ifadede gözleri oynatmasını beklemek: yalnız nötr gözlere etki
  ederler.
- Gözleri bir `ink` prop'uyla başka renge boyamak istemek: LedEyes'ta yoktur; `color` kullan.
