`nextFrame(fn, phase?)`, bir fonksiyonu hareket motorunun ortak saatinin bir sonraki karesinde, seçtiğin aşamada bir kez
çalıştırır. Kare doğrulukta bir `setTimeout(fn, 0)` gibi düşün: tarayıcı çizmeye hazırlanana kadar bekler, orada
yaptığın şey hemen sonraki resme girer ve her animasyonla aynı kurallara uyar (tek döngü, sıralı dört aşama).

## Ne zaman kullanılır

- "Bu çizimden sonra" bir kez bir şey yapmak, örneğin yeni eklenen bir elemana odaklanmak ya da yerleşim oturduktan
  sonra animasyon başlatmak: **nextFrame**.
- DOM okuması: kısayol **measure** (`nextFrame(fn, "read")`). DOM yazması: **mutate** (`"write"`).
- Sen durdurana kadar her karede çalışacak bir şey: **onFrame**.
- Milisaniye cinsinden bir gecikme: düz `setTimeout`; `nextFrame` kareyle ilgilidir, süreyle değil.

## Nasıl çalışır

Motor her aşama için bir kuyruk tutar: `"read"`, `"update"` (varsayılan), `"write"` ve `"render"`. Her karede kuyrukları bu
sırayla boşaltır. `nextFrame` fonksiyonunu sarar, seçilen aşamanın kuyruğuna koyar ve saat uyuyorsa uyandırır (saat,
ona kimse ihtiyaç duymadığında uyur ve arka plan sekmelerinde durur; fonksiyonun sekme tekrar çizildiğinde çalışır).
Fonksiyon bir kez `(time, dt)` ile çağrılır: motorun saat zamanı (ms) ve önceki kareden bu yana geçen süre. İkisi de
genel hızla ölçeklenir.

Çalışmakta olan karenin daha önceki bir aşamasında sıraya konan fonksiyon aynı karede çalışır; aynı ya da daha sonraki
aşamadan konan, sonraki kareyi bekler. İçeride fırlatılan hatalar `console.error` ile yazılır, kareyi bozmaz. Sıradaki
fonksiyonlar hareket durdurulmuşken de çalışır.

## Parametreler

- `fn` - `(time, dt) => void`.
- `phase` - `"read"`, `"update"` (varsayılan), `"write"` ya da `"render"` (canvas / WebGL çizimi).

## Dönüş değeri

Bir iptal fonksiyonu; kareden önce çağırırsan `fn` atlanır.

## Örnek

```tsx
import { nextFrame } from "march/motion";

function SearchBox() {
  let $open = false;
  // an action: runs when the input is created, and the cancel function it returns runs when the input is removed
  const focusSoon = (el: HTMLInputElement) => nextFrame(() => el.focus(), "write");
  return <div>
    <button on:click={() => { $open = !$open; }}>Search</button>
    {/* the input is in the DOM and laid out by the next frame, so focus() works */}
    <If when={$open}><input use:focusSoon placeholder="Search" /></If>
  </div>;
}
```

## Sık yapılan hatalar

- Milisaniyelik gecikme için kullanmak: sonraki karede, yani yaklaşık 16 ms sonra tetiklenir; daha geç değil.
- Varsayılan `"update"` aşamasına DOM yazması koyup aynı karede arkasından okuma yapmak: `"read"` ya da `"write"` seç
  (ya da `measure` / `mutate` çağır) ki okumalar yazmalardan önce kalsın.
- Sahibi gittikten sonra iptal etmemek: dönen fonksiyonu sakla, `onCleanup` içinde çağır.
