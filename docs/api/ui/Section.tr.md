`Section`, bir sayfanın başlıklı bölümüdür: bir başlık, isteğe bağlı bir açıklama satırı, başlığın sağında isteğe bağlı eylem
düğmeleri ve altında sizin içeriğiniz. Bir ayarlar sayfası tipik olarak Section yığınıdır ("Profil", "Güvenlik",
"Bildirimler"); her biri bir form ya da liste taşır. Gerçek bir `<section>` öğesi ve bir `<h2>` çizer.

## Ne zaman kullanılır

- Sayfa tek ekranda adlandırılmış parçalara bölünüyor: **Section**.
- Sayfanın kendisi başlık, ekmek kırıntısı, sekme ya da sayfa düzeyi eylem istiyor: **Page** (Section onun içinde durur).
- Kendi kenarlığı, dolgusu ve altlığı olan kutulu bir yüzey (pano kutucuğu): **Card**.
- Form içinde `<fieldset>` ve `<legend>`'lı alan grubu: kendi fieldset'lerini çizen `<Form sections={[…]}>`.
- Menü ya da yan panel içinde küçük büyük harfli başlık: **SectionLabel**.

## Nasıl çalışır

`Section` bir kez çalışır ve öğeyi döndürür; hiçbir şey yeniden çizilmez. Yalnızca `title` ya da `actions` verirseniz bir
başlık bölümü çizer; bu bir `PanelHeader`'dır (başlık `h2` olarak, açıklama altında, eylemler sağda). `children` başlığın
ardından, küçük aralıklı bir flex sütununda gelir; üst üste blokların boşlukları kenar boşluğu gerekmeden ayarlanır.

`title`, `description` ve `class` düz değer **ya da** fonksiyon / sinyal alır (`title={() => $name}`); yalnızca o metin
güncellenir. `actions` bir düğüm, düğüm dizisi ya da `action()` nesneleridir: bir eylem, kendi izin denetimini, onayını ve
meşgul durumunu taşıyan küçük bir `ActionButton` olur ve kullanıcı çalıştıramıyorsa gizlenir. Başka her değer olduğu gibi
çizilir; yani `<Button>` ya da `<Menu>` de olur.

Başlık ve parçalarının biçimlenebilir kararlı sınıfları vardır: `.m-section`, `.m-section-head`, `.m-section-title`,
`.m-section-desc`, `.m-section-actions`.

## Prop'lar

- `title` — başlık metni (`h2` içinde). Başlık ya da eylem yoksa başlık bölümü hiç çizilmez.
- `description` — başlığın altında kısa, daha sönük bir satır. Başlık bölümünün içinde durduğundan yalnızca `title` ya da
  `actions` da verilmişse görünür.
- `actions` — başlığın sağındaki düğmeler: bir düğüm, liste ya da `action()` nesneleri. Dar ekranlarda yeni satıra sarar.
- `class` — `<section>`'a eklenen sınıflar.
- `children` — başlığın altındaki içerik.

## Örnek

```tsx
import { Page, Section, Button, Form, action } from "march/ui";

const rotateKey = action("Rotate key", async () => { await fetch("/api/keys/rotate", { method: "POST" }); }, { confirm: "Rotate the API key?" });

export function SecurityPage() {
  let $twoFactor = true;
  return <Page title="Account">
    <Section title="Profile" description="Shown to your teammates.">
      <Form schema={{ name: "text", email: "email" }} onSubmit={(v) => console.log(v)} />
    </Section>

    <Section title="Security" actions={[rotateKey, <Button variant="ghost" on:click={() => { $twoFactor = !$twoFactor; }}>
      {() => ($twoFactor ? "Disable 2FA" : "Enable 2FA")}
    </Button>]}>
      <p>{() => ($twoFactor ? "Two-factor sign-in is on." : "Two-factor sign-in is off.")}</p>
    </Section>
  </Page>;
}
```

## Erişilebilirlik ve klavye

`<section>`'ın bir başlığı vardır ama `aria-labelledby`'si yoktur; bu yüzden adlandırılmış bir bölge olarak duyurulmaz,
ekran okuyucu kullanıcıları içinde `h2`'si üzerinden gezinir. Sayfalarda genelde tek `h1` (Page başlığı) vardır; `h2`
anahtar yapıyı doğru tutar: Section başlığını kendiniz başka bir başlık düzeyine sarmayın. Eylemler Tab sırasındaki gerçek
düğmelerdir.

## Sık yapılan hatalar

- Yalnız `description` vermek: başlık bölümü (dolayısıyla açıklama) çizilmez. Bir `title` ekleyin.
- Kart gibi kullanmak: kenarlığı ya da arka planı yoktur; yüzey istiyorsanız içeriği bir `Card` ile sarın.
- `title`'a kendiniz `<h2>` koymak: başlık zaten bir `h2`'dir.
- `title`'ı anlık değer olarak vermek (`title={$name.peek()}`): canlı başlık için fonksiyon verin (`title={() => $name}`).
