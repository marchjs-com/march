`AuthLayout`, giriş, kayıt ve parola sıfırlama ekranları için tam sayfalık çerçevedir. Başlığı ve alt bilgisi olan, ortalanmış
bir form sütunu verir; `aside` verirseniz yanında markalı bir vitrin paneli de çizer (ızgaralı gradyan örgü, bir manşet,
kısa bir tanıtım ve birkaç öne çıkan satır). Formu alt öğe olarak verirsiniz; geri kalanı yerleşim yapar, sizden stil istemez.

## Ne zaman kullanılır

- Uygulamanın "içeri girmeden önceki" her ekranı: giriş, kayıt, parolamı unuttum, davet kabulü: **AuthLayout**.
- Girişten sonraki uygulama sayfası: `AppShell` ya da `Page` kullanın.
- Mevcut bir sayfanın üstünde küçük bir giriş penceresi: `Form` içeren bir `Dialog` daha hafiftir.

## Prop'lar

- `brand`: genelde bir `<Brand />`. Form sütununun üstünde, `aside` varsa vitrin tarafında gösterilir. Bölünmüş yerleşimde geniş
  ekranda vitrinde, dar ekranda formun üstünde görünür; hiçbir zaman ikisinde birden değil.
- `title`: form sütununun başlığı (bir `h1`). Metin, düğüm ya da erişimci alır.
- `subtitle`: başlığın altında tek kısa satır.
- `aside`: **bölünmüş yerleşimi** açar ve vitrin tarafını doldurur: `{ headline, text, points, foot }`. `headline` bir `h2`,
  `text` bir paragraf, `points` `{ icon, title, text }` öne çıkan satırların listesi, `foot` altta küçük metin (telif
  satırı, alıntı). Her alan isteğe bağlıdır. `aside` yoksa yerleşim tek ortalanmış sütundur.
- `footer`: formun altındaki içerik: bağlantılar ("Parolamı unuttum"), yasal metin.
- `class`: köke eklenen sınıflar.
- `children`: formun kendisi (girdiler, düğmeler).

## Nasıl çalışır

AuthLayout, isteğe bağlı `<aside>` (süs amaçlı örgü ve ızgarayla; bunlar yardımcı teknolojilerden gizlidir) ve form
sütununu taşıyan bir `<section>` (marka, başlık, alt öğeleriniz, alt bilgi) içeren bir `<main>` çizer. `aside` varsa kök
`m-auth-split` sınıfını alır: geniş ekranda iki sütun. Yaklaşık 960 px altında aside CSS ile gizlenir ve marka formun
üstüne taşınır; telefonlar yalnız formu görür. Her şey durağan işaretlemedir; yalnız `title`, `subtitle` ve `class` sonradan
güncellenen erişimci kabul eder. `aside` ve `footer` bir kez okunur.

## Örnek

```tsx
import { AuthLayout, Brand, Form } from "march/ui";

export const SignIn = () => (
  <AuthLayout
    brand={<Brand mark="O" name="Orbit" />}
    title="Welcome back"
    subtitle="Sign in to your workspace"
    aside={{
      headline: "Everything in one place",
      text: "Plan, ship and review without leaving the page.",
      points: [{ icon: "✓", title: "Secure by default", text: "Two-factor sign-in and audit log." }],
      foot: "© 2026 Orbit",
    }}
    footer="By signing in you accept the terms of use."
  >
    <Form
      schema={{ email: { type: "email", label: "Email", required: true }, password: { type: "password", label: "Password", required: true } }}
      submitLabel="Sign in"
      onSubmit={(v) => api.signIn(v)}
    />
  </AuthLayout>
);
```

## Sık yapılan hatalar

- Alt öğelere ikinci bir `<h1>` koymak: yerleşim `title` değerini zaten sayfanın `h1`'i olarak çizer.
- Aside içeriğinin telefonlarda görünmesini beklemek: ~960 px altında gizlenir; önemli olan her şeyi form sütununda tutun.
- Başka bir sayfa kabuğuna sarmak: bu bir bütün sayfadır (`<main>`), bölüm değil.
