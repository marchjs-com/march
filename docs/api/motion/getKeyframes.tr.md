`getKeyframes(name)`, hareket motorunun kayıt defterinde **adlandırılmış bir keyframe tanımını** arar ve onu oynatmak
için gerekenleri döndürür: karelerini ve varsayılan zamanlamasını. Adlar `keyframes()`, `preset()` ve
`installPresets()`'ten gelir. `animate(el, "fadeUp")`'ın "fadeUp"'ı bulma yolu budur.

## Ne zaman kullanılır

- Bir ad ardındaki gerçek kareye ya da zamanlamaya bir araç ya da editör için ihtiyacınız varsa: "shake"in karelerini
  göstermek, bir ön ayarı kendi ayarınıza başlangıç olarak kopyalamak.
- Bir adı kullanmadan önce var olup olmadığını denetlemek için: yoksa `null` döner (`animate(el, "bilinmeyen")` hata
  fırlatırdı).
- Yalnızca bir animasyon oynatmak için: adı `animate()`'e verin, o bunu sizin yerinize çağırır. Tüm adları listelemek
  için: `keyframeNames()`.

## Nasıl çalışır

Kayıt defteri iki tür kayıt tutar: kendi `frames` değeri olan keyframe'ler ve başka keyframe'lere farklı zamanlamayla
işaret eden ön ayarlar (`preset("modalIn", "zoomIn", { duration: 180 })`). `getKeyframes` ikisini de çözer:

- Keyframe'ler için kayıtlı tanımı döndürür.
- Ön ayar için zinciri temel keyframe'e kadar izler ve `{ name, frames, defaults }` döndürür; `defaults`, temel
  zamanlamanın üstüne ön ayarın kendi zamanlaması bindirilmiş hâlidir.
- Ad ya da bir ön ayarın işaret ettiği keyframe kayıtlı değilse `null` döner.

Yerleşik kümedeki ön ayarlar (`fadeIn`, `fadeUp`, `pop`, …) ancak `installPresets()` çalıştıktan sonra vardır.

## Parametreler

- `name` (`string`): kayıtlı bir keyframe ya da ön ayar adı.

## Dönüş değeri

`{ name, frames, defaults } | null`. `frames`, kaydettiğiniz keyframe nesnesi ya da dizisidir; `defaults` bir
`Timing`'dir (`duration`, `delay`, `easing`, `iterations`, `direction`, `fill`, `endDelay`; hepsi isteğe bağlı).

## Örnek

```ts
import { installPresets, keyframes, preset, getKeyframes, animate } from "march/motion";

installPresets();
keyframes("slideDown", { transform: ["translateY(-100%)", "none"] }, { duration: 240, easing: "out" });
preset("drawerOpen", "slideDown", { duration: 400, easing: "spring" });

console.log(getKeyframes("drawerOpen")?.defaults); // { duration: 400, easing: "spring" }
console.log(getKeyframes("fadeUp")?.frames);       // { opacity: [0, 1], transform: [...] }
console.log(getKeyframes("nope"));                 // null

animate(document.querySelector(".drawer")!, "drawerOpen");
```

## Sık yapılan hatalar

- `installPresets()`'ten önce çağırıp yerleşik adlar için `null` görüp şaşırmak.
- Dönen `frames`'i değiştirmek: o kayıtlı nesnenin kendisidir; sonraki her oynatma değişikliği görür.
- Bir keyframe nesnesi vermeyi beklemek: yalnızca ada göre arar.
