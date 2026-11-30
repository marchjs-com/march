`loadPhoneFormats()`, `phone()` için gereken ulusal telefon numarası biçimleri tablosunu getirir ve önbelleğe alır. Tablo
ayrı ve küçük bir parçadır; telefon alanı göstermeyen sayfa onu indirmez. Bu işlevi kendin çağırmak yalnızca bir
iyileştirmedir.

## Ne zaman kullanılır

- Bir telefon alanının çıkacağını biliyorsun (kayıt adımı, pencere) ve kullanıcı yazmaya başlamadan biçimlerin hazır olmasını
  istiyorsun: erken çağır, örneğin sayfa yüklenirken.
- Tablonun kendisi lazım (ülke, telefon kodu, ulusal desen), örneğin kendi ülke seçicin için.
- Aksi hâlde çağırmazsın: `phone()` bunu senin için çağırır.

## Nasıl çalışır

İlk çağrı veriyi dinamik `import()` ile yüklemeye başlar; sonraki çağrılar aynı promise'i döndürür, yani bir kez yüklenir.
Promise, yaklaşık 50 ülke için `[iso, dial, national]` satırlarından oluşan salt okunur bir listeyle çözülür, örneğin
`["GB", "44", "9999 999999"]`; ulusal metin bir desendir (`9` rakam, `[ ]` isteğe bağlı). Tablo gelene kadar `phone()`
maskesi rakamları genel biçimde gruplar (`999 999 999 999[999]`); maskenin `ready` promise'i veri gelince çözülür ve alan
doğru gruplarla yeniden biçimlenir, yazılan numara kaybolmaz.

Tabloda olmayan ülke genel gruplamada kalır.

İçe aktarma başarısız olursa (çevrimdışı) ret önbelleğe alınmaz: çağrı reddedilir, bir sonraki çağrı yeniden dener.

## Örnek

```tsx
import { onMount } from "march";
import { TextInput } from "march/ui";
import { loadPhoneFormats, phone } from "march/mask/presets";

export function SignupStep() {
  // warm the cache while the user reads the first fields
  onMount(() => { void loadPhoneFormats(); });
  return <TextInput mask={phone({ country: "GB" })} maskValue="parsed" />;
}
```

## Sık yapılan hatalar

- Alanı çizmeden önce beklemek: gerekmez, maske kendini günceller.
- Dönen satırları değiştirmek; tüm telefon maskeleri onları paylaşır.
