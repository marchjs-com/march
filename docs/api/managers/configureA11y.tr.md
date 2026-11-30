`configureA11y`, erişilebilirlik yöneticisinin seçeneklerini ayarlar. Açılışta, `a11y` henüz okunmadan bir kez
çağırırsınız: tercihlerin nerede saklanacağını, neyle başlayacağını ve March'ın sayfayı gerçekten değiştirip
değiştirmeyeceğini seçersiniz. Seçenekler mevcut yapılandırmayla birleşir; vermediğiniz her şey varsayılanında kalır.

## Ne zaman kullanılır

- Farklı başlangıç tercihleri istiyorsanız (örneğin sakin bir ürün için varsayılan olarak azaltılmış hareket).
- Tercihler cihazda saklanmamalıysa (ortak kiosk, testler): `storage: null`.
- Aynı kökende iki uygulama çalışıp birbirinin seçimini ezmemeliyse: her birine ayrı `storageKey` verin.
- Tercihleri yalnız okuyup kendiniz uygulamak istiyorsanız: `apply: false`.

## Parametreler

`configureA11y(config: Partial<A11yConfig>)`:

- `defaults` (`A11yPrefs`): kullanıcı bir şey değiştirmeden önceki tercihler. Varsayılan `DEFAULT_PREFS`:
  `motion: "system"`, `contrast: false`, `fontScale: 1`; `underlineLinks`, `textSpacing`, `strongFocus` `false`.
  Nesnenin tamamını değiştirir, bu yüzden her anahtarı verin.
- `storageKey` (`string`, varsayılan `"m.a11y"`): JSON kaydının saklandığı anahtar.
- `storage` (`{ getItem, setItem, removeItem } | null`, varsayılan `localStorage`): saklama yeri. `null` yalnız bellekte
  tutar. Hata fırlatan bir depolama (engellenmiş çerezler) sessizce belleğe düşer.
- `apply` (`boolean`, varsayılan `true`): `<html>` özniteliklerini, kök yazı boyutunu ve hareket geçersiz kılmasını
  ayarlar. `false` ile yönetici tercihleri yine saklar ve bildirir, ama sayfada hiçbir şeyi değiştirmez.

## Nasıl çalışır

`configureA11y`, `a11yManager.configure`'ı çağırır. O da nesneyi yapılandırmayla birleştirir ve canlı örneği kapatır;
yeni seçenekler bir sonraki kullanımda etkili olur. Kapatma sayfayı sıfırlar (bayraklar kalkar, yazı boyutu geri gelir),
sonra yeni örnek depoyu yeniden okuyup bulduğunu uygular.

## Örnek

```ts
import { configureA11y, a11y } from "march/managers";

// Run before the first a11y.prefs() / a11y.set() call
configureA11y({
  storageKey: "shop.a11y",
  defaults: {
    motion: "reduce",       // calm by default
    contrast: false,
    fontScale: 1,
    underlineLinks: true,   // links always underlined
    textSpacing: false,
    strongFocus: false,
  },
});

a11y.prefs().underlineLinks; // true until the person changes it
```

## Sık yapılan hatalar

- Kısmi `defaults` vermek (örneğin yalnız `{ motion: "reduce" }`): eksik anahtarlar `undefined` olur. Önce
  `DEFAULT_PREFS`'i yayın: `defaults: { ...DEFAULT_PREFS, motion: "reduce" }`.
- Geç çağırmak: kullanıcı tercih kaydettiyse kayıtlı değerler `defaults`'a üstün gelir.
