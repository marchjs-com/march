`Divider` içeriği ayıran ince bir çizgi çizer: bir sayfanın ya da menünün bölümleri arasında, alan grupları arasında ya
da bir satırdaki öğelerin arasında. Üç biçimi vardır: düz yatay çizgi, ortasında kısa bir etiket olan yatay çizgi
("Google ile giriş" ile e-posta formu arasındaki "ya da") ve satır içi ayraçlar için dikey çizgi (araç çubuğundaki
düğmeler, alt bilgideki bağlantılar arasında). Çizgi temanın kenarlık rengini ve kalınlığını kullanır.

## Ne zaman kullanılır

- Aynı yüzeye ait iki blok arasında görsel bir kırılma: **Divider**.
- Bütün alanları bir başlıkla ayırmak: çizgiden çoğu zaman bir bölüm başlığı, **SectionLabel** ya da bir **Card** daha
  iyi okunur.
- Boşluk tek başına yetiyorsa: her yere çizgi eklemek yerine çevredeki **Stack**'in `gap`'ini büyüt.

## Nasıl çalışır

`Divider` bir kez çalışır ve elementi prop'larına göre seçer; biçime `label` ve `vertical` oluşturma anında karar
verir:

- prop yok: üst kenarlığı ve 1rem dikey kenar boşluğu olan bir `<hr class="m-divider">`;
- `label`: metni bir `<span>` içinde, kalan genişliği paylaşan iki çizginin arasında taşıyan bir
  `<div class="m-divider m-divider-label" role="separator">`; metin küçük ve soluktur;
- `vertical`: bir `<span class="m-divider m-divider-v" role="separator" aria-orientation="vertical">`; bulunduğu flex
  satırının yüksekliğine uzanan, iki yanında 0.5rem boşluk olan satır içi bir blok.

Etiket metni ve `class` bağlamadır, sonradan değişebilir; ikisi birden verilirse `label`, `vertical`'a üstün gelir.

## Prop'lar

- `label` — yatay çizginin ortasındaki metin (`"ya da"`, `"Bugün"`). Metin ya da erişimci.
- `vertical` — satır içi öğeler arasında dikey ayraç için `true`. Uzanabileceği bir satırın içinde kullan (satır yönlü
  bir **Stack**, bir **Toolbar**).
- `class` — çizgiye eklenen sınıf; ör. kenar boşluğunu değiştirmek için.

## Örnek

```tsx
import { Divider, Stack, Button, TextInput, Field } from "march/ui";

function SignIn(props: { google: () => void; email: (address: string) => void }) {
  let $address = "";
  return <Stack gap={4}>
    <Button block on:click={props.google}>Continue with Google</Button>
    {/* a labelled rule: "or" sits in the middle */}
    <Divider label="or" />
    <Field label="Email"><TextInput bind:value={$address} type="email" /></Field>
    <Button variant="primary" block on:click={() => props.email($address)}>Send a sign-in link</Button>
    <Stack direction="row" gap={0} justify="center">
      <Button variant="link">Privacy</Button>
      <Divider vertical />
      <Button variant="link">Terms</Button>
    </Stack>
  </Stack>;
}
```

## Erişilebilirlik ve klavye

Düz biçim yerel bir `<hr>`'dir; yardımcı teknoloji onu zaten ayraç olarak duyurur. Etiketli ve dikey biçimler
`role="separator"` taşır; dikey olan ayrıca `aria-orientation="vertical"` der. Etiketli ayracın metni ayracın parçası
olarak okunur. Ayraçlar odaklanamaz ve klavye davranışları yoktur.

## Sık yapılan hatalar

- Flex satırı dışında dikey ayraç: uzanacak yüksekliği olmaz ve kaybolur. Satır yönlü bir Stack'e ya da Toolbar'a koy.
- `vertical`'ı ya da `label`'ı sonradan bir sinyalle açıp kapamak: biçim bir kez seçilir. `<If>` ile iki ayrı ayraç
  çiz.
- Kart listesinde aralık taklidi için ayraç kullanmak: çizgiler kartların kendi kenarlıklarıyla çiftlenir; gap kullan.
