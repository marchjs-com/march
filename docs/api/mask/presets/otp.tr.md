`otp()` kullanıcının SMS, e-posta ya da doğrulayıcı uygulamadan aldığı tek kullanımlık kod için maskedir: sabit sayıda
karakter, varsayılan olarak altı rakam. Telefona, gelen iletideki kodu önermesini söyler.

## Ne zaman kullanılır

- Tek alana yazılan doğrulama, giriş ya da sıfırlama kodu: **otp**.
- Ayrı kutulara bölünmüş kod: `CodeInput` bileşeni; bu maske tek alan içindir.
- Kart güvenlik kodu: **cardCvc**. Tireli lisans anahtarı: **licenseKey**.

## Nasıl çalışır

`length` (varsayılan 6) yuva sayısıdır. Hepsi rakam alır, `letters: true` ile harf ya da rakam; harfler büyütülmez.
Klavye sayısaldır, `letters` ile metin klavyesi. Otomatik doldurma ipucu `one-time-code`'dur; telefon gelen SMS'ten
kodu doldurabilir ya da klavyenin üstünde dokunmaya sunar. İpucu metni doğru uzunlukta sıfırlardır. Yapıştırılan
metinden uymayanlar (boşluk, tire) atılır; `123 456` → `123456`. Tüm yuvalar dolunca alan tamamdır; göndermek için doğru an
budur.

Ham değer kodun kendisidir; ayraç ve denetim yoktur, çünkü doğru kodu yalnızca sunucu bilir.

## Örnek

```tsx
import { TextInput, Field } from "march/ui";
import { otp } from "march/mask/presets";

export function Verify({ send }: { send: (code: string) => void }) {
  let $code = "";
  return (
    <Field label="SMS ile gelen kod">
      <TextInput bind:value={$code} mask={otp({ length: 6 })} onComplete={(s) => send(s.raw)} />
    </Field>
  );
}
```

## Sık yapılan hatalar

- Yalnızca düğmeyle göndermek: altı haneli kod dolar dolmaz gitsin diye `onComplete` kullan.
- `letters: true` ile büyük harf beklemek: harfler yazıldığı gibi kalır; sunucuda harf büyüklüğünü yok sayarak karşılaştır.
