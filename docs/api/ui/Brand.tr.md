`Brand`, ürünün logo bloğunu çizer: ürün adının yanında küçük bir işaret (ikon, harf ya da herhangi bir düğüm) ve adın
altında isteğe bağlı ikinci bir satır. Kenar çubuğunun üstüne, üst çubuğa ya da giriş formunun üstüne koyduğunuz parçadır.
`href` verirseniz tüm blok ana sayfaya giden bir bağlantıya dönüşür.

## Ne zaman kullanılır

- Uygulama kabuğunda, gezinti rayında ya da giriş ekranında logo ve ad: **Brand**.
- Yalnız resimli bir logo (`<img>` dosyası): doğrudan bir görsel bileşeni kullanın; `Brand` işaret + metin içindir.
- `AuthLayout` içinde `brand` prop'u olarak verin; vitrin tarafında ve dar ekranlarda formun üstünde çizilir.
- Oturum açmış kişi (avatar, ad, menü): bu `UserMenu`'dür, Brand değil.

## Prop'lar

- `mark`: addan önceki simge. Bir ikon (`march/icons`'tan, örneğin `defineIcon` ile yapılmış), düz metin (örneğin bir harf;
  metin her zaman metin olarak çizilir, ikon adı olarak aranmaz) ya da bir düğüm. Verilmezse işaret çizilmez.
- `name`: **zorunlu**. Ürün adı; metin, düğüm ya da değişebilsin diye erişimci (dil, beyaz etiket).
- `sub`: adın altında küçük ikinci satır (ürün, "Staging" gibi ortam). İsteğe bağlı.
- `href`: bir rota yolu. Verilirse blok yönlendiricinin `Link`'i olarak çizilir (istemci tarafı gezinti); verilmezse düz bir
  `<span>`'dır. Daralan bir gezinti rayında metin kısmı CSS ile gizlenir, yalnız işaret kalır.
- `size`: `"md"` (varsayılan) ya da `"lg"` (daha büyük, giriş sayfaları için).
- `class`: köke eklenen ek CSS sınıfları. Metin, dizi, nesne ya da erişimci.

## Nasıl çalışır

Brand bir kez çalışır ve öğelerini kurar; `name`, `sub` ve `class` erişimciler içinde okunur, yani bir sinyal ya da getter
vermek yalnız o metni günceller. `mark` ve `sub`'ın var olup olmadığı bileşen çalıştığı anda belirlenir; bunları baştan
seçin. Satır içi stil yoktur: görünüm temanın CSS'inden gelir, işaret renklerinizi ve vurgunuzu izler.

## Örnek

```tsx
import { Brand, AuthLayout } from "march/ui";
import { defineIcon } from "march/icons";

// Your logo as an icon definition (SVG path data); a plain letter works too
const logo = defineIcon("orbit", ["M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z"]);

let $env = "Staging";

export const Sidebar = () => (
  <nav>
    <Brand mark={logo} name="Orbit" sub={() => $env} href="/" />
  </nav>
);

export const SignIn = () => (
  <AuthLayout brand={<Brand mark="O" name="Orbit" size="lg" />} title="Sign in">
    {/* the form */}
  </AuthLayout>
);
```

## Erişilebilirlik ve klavye

`href` ile blok gerçek bir bağlantıdır; Tab ile odaklanır, Enter ile etkinleşir ve erişilebilir adı ürün adıdır (alt satırla
birlikte). `href` yoksa düz metindir, odaklanmaz. İşaret süs amaçlıdır.

## Sık yapılan hatalar

- `name`'i unutmak: zorunludur; tek başına işaret ekran okuyuculara okunmaz.
- `mark` olarak görsel URL'si metni vermek: metin olarak çizilir. Bir ikon kullanın ya da oraya bir görsel düğümü koyun.
- Başlangıçta `undefined` olan `sub`'ın ilk çizimden sonra belirmesini beklemek.
