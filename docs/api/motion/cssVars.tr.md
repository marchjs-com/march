`cssVars(el, vars)` CSS özel özelliklerini (`--hue`, `--progress`) animasyonlanabilir yapar. Tarayıcı için özel özellik yalnızca
metindir; bu yüzden varsayılan olarak animasyonu süzülmek yerine yarıda sıçrar. `cssVars` her değişkeni bir türle kaydeder
(`CSS.registerProperty` ile `@property`); sonrasında tarayıcı onu yerel olarak ara değerler. Hareket motorunun animasyonlayabileceği
bir hedef döndürür.

## Ne zaman kullanılır

- CSS'inizde birçok şeyi süren tek bir değişken (bir kartı boyayan `--hue`, halka ilerlemesi için `--p`): **cssVars**;
  değişkeni okuyan her kural animasyonu izler.
- Tek bir öğenin normal özelliği (`opacity`, `transform`): doğrudan animasyonlayın.
- CSS olmayan sayılar (sayaç, canvas): **animateValue**.

## Nasıl çalışır

`vars`, bir değişken adını **söz dizimine** (`"<number>"`, `"<length>"`, `"<percentage>"`, `"<angle>"`, `"<color>"`) ya da
`{ syntax, initial }` nesnesine eşler. Yalnızca söz dizimi metni verirseniz başlangıç değeri ondan seçilir (`<color>` transparent,
`<length>` `0px`, `<percentage>` `0%`, `<angle>` `0deg`, diğerleri `0`). Her ad belge için bir kez, `inherits: true` ile kaydedilir;
aynı adı yeniden kaydetmek yok sayılır; bu yüzden bir değişken için uygulama genelinde tek tür kullanın. `CSS.registerProperty`
olmayan yerde değişken yine değişir, ama tarayıcı onu ara değerleyemez.

Dönen hedef `{ el, [DRIVER] }` biçimindedir. Bunu bir `timeline()` adımına verin
(`timeline().add(target, { "--hue": [0, 360] })`); motor değişkeni öğenin satır içi stiline yazar. Mümkünse yerel (WAAPI)
çalışır; küresel hız, "hepsini durdur" ve azaltılmış hareket geçerlidir.

## Parametreler ve dönüş

- `el`: değişkeni satır içi stiline alacak öğe.
- `vars`: `Record<ad, söz dizimi | { syntax, initial }>`.
- Dönüş: bir `CssVarTarget`.

## Örnek

```tsx
import { cssVars, timeline } from "march/motion";

// CSS: .ring { background: conic-gradient(var(--c) calc(var(--p) * 1%), #0000 0) }
function Ring(props: { value: number }) {
  let ring!: HTMLElement;

  const target = (el: HTMLElement) =>
    cssVars(el, { "--p": "<number>", "--c": "<color>" });

  const play = () => {
    timeline()
      .add(target(ring), { "--p": [0, props.value], "--c": ["#e53", "#2b6"] }, { duration: 900, easing: "out" })
      .play();
  };

  return <div class="ring" bind:this={ring} on:click={play} />;
}
```

## Sık yapılan hatalar

- Aynı ad için iki farklı söz dizimi: ilk kayıt geçerli olur.
- Birimsiz sayı söz dizimini `calc()` içinde kullanıp CSS'te birimi unutmak (`calc(var(--p) * 1%)`).
- Animasyon sürerken değişkeni JavaScript'ten okumak: okuduğunuz değer, motorun yazdığı ya da hesaplanmış stilden gelir.
