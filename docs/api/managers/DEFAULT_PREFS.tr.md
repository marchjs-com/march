`DEFAULT_PREFS`, erişilebilirlik yöneticisinin başlangıç tercih kümesidir: hareket için sistemi izle, normal kontrast,
%100 yazı boyutu ve fazladan alt çizgi, aralık ya da odak halkası yok. `a11y.reset()` bu değerlere döner ve
`configureA11y({ defaults })` için varsayılandır.

## Ne zaman kullanılır

- Kendi varsayılanlarınızı standart olanlardan başlatmak için: `{ ...DEFAULT_PREFS, strongFocus: true }`.
- Kişinin güncel seçimlerini varsayılanlarla karşılaştırmak için, örneğin değişen ayarları vurgulamak.
- Günlük kod `a11y.prefs()` (güncel değerler) okur ve `a11y.set(...)` ile değiştirir.

## Alanlar

- `motion: "system"` — animasyonlar işletim sisteminin "hareketi azalt" ayarını izler; `"reduce"` hep azaltır,
  `"full"` hep çalıştırır.
- `contrast: false` — ek metin ve kenarlık kontrastı yok.
- `fontScale: 1` — yazı boyutu çarpanı (1 = %100); verilen değer 0,85 ile 2 arasına sıkıştırılır.
- `underlineLinks: false` — bağlantılar yalnız üzerine gelince altı çizilir.
- `textSpacing: false` — WCAG 1.4.12 aralığı yok (satır yüksekliği 1,5, harf 0,12em, sözcük 0,16em).
- `strongFocus: false` — kalın halka yerine normal odak halkası.

## Nasıl çalışır

Sabit bir nesnedir. Yönetici bunu `config.defaults` olarak kullanır: hiçbir şey saklanmamış ziyaretçi bu değerlerle
başlar, eksik ya da geçersiz alanları olan saklı kayıt bunlara döner, `reset()` ve `dispose()` bunları uygular.
Uygulamak, `<html>` üzerine nitelikler (`data-m-a11y-contrast`, `-links`, `-spacing`, `-focus`), `fontScale` için kök
yazı boyutu ve animasyon motorunun hareket geçersiz kılmasını ayarlamak demektir.

## Örnek

```ts
import { configureA11y, DEFAULT_PREFS, a11y } from "march/managers";

// A reading app: start with larger text and spacing, the visitor can still change them
configureA11y({ defaults: { ...DEFAULT_PREFS, fontScale: 1.15, textSpacing: true } });

const changed = () => JSON.stringify(a11y.prefs()) !== JSON.stringify(DEFAULT_PREFS);
```

## Sık yapılan hatalar

- `DEFAULT_PREFS`'i doğrudan değiştirmek: yeni bir nesneye yayın (spread).
- `fontScale` değerini 0,85 ile 2 dışına koymak: reddedilmez, sıkıştırılır.
- Kısmi bir `defaults` nesnesi vermek: tam kümeyi, `DEFAULT_PREFS`'ten yayarak verin.
