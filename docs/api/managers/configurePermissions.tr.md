`configurePermissions`, tarayıcı izinlerini (konum, bildirim, kamera, mikrofon ve diğerleri) onay kategorilerinize bağlar
ve bir iznin nasıl isteneceğini eklemenize ya da değiştirmenize olanak verir. İzin yöneticisi (`permissions()`) her
özelliğin durumunu sinyal olarak gösterir ve hepsi için tek bir `request()` akışı sunar. Bu fonksiyon o akışın
kurallarını ayarlar.

## Ne zaman kullanılır

- Bir tarayıcı izninin, kişi önce bir onay kategorisini kabul edene kadar beklemesi gerekiyorsa (örneğin `geolocation`
  için "preferences").
- Bir iznin yerleşik istek akışı yoksa ya da kendi akışınızı istiyorsanız (özel bir donanım API'si).
- Varsayılanlar (onay bağı yok, yerleşik istemler) yetiyorsa: hiç çağırmayın.

## Nasıl çalışır

`configurePermissions(config)` seçenekleri birleştirir ve çalışan yöneticiyi kapatır; sonraki `permissions()` çağrısı
yenisini kurar. Sonra `request(name)` şöyle işler: izin bir kategoriye bağlıysa ve o kategori verilmemişse tarayıcı
istemi göstermeden `"blocked"` ile biter. `rationale` verip false dönerse yine `"blocked"` olur. Aksi halde o ada ait
isteyici çalışır ve yeni durumu döner. Yerleşik isteyiciler konum, bildirim, kamera, mikrofon, pano okuma/yazma, kalıcı
depolama, ekran kilidi (wake lock) ve MIDI'yi kapsar. Bir izni kullanan yöneticiler (`locator()` konum için,
`notifications()`) sormadan önce `consented()` kontrol eder.

## Parametreler

- `config.consent` — `Partial<Record<string, ConsentCategory>>`: izin adından onay kategorisine (`"necessary"`,
  `"preferences"`, `"analytics"`, `"marketing"`, `"thirdParty"`). Varsayılan `{}`: hiçbir şey kapıya bağlı değil.
- `config.requesters` — `Record<string, () => Promise<PermissionState>>`: izin adına göre kendi istek akışlarınız;
  yerleşiklerin önüne geçer. Her biri `"granted"`, `"denied"`, `"prompt"` ya da `"unsupported"` döner.

## Dönüş değeri

Yok (`void`).

## Örnek

```ts
import { configurePermissions, permissions } from "march/managers";

configurePermissions({
  consent: { geolocation: "preferences", camera: "thirdParty" },
  requesters: {
    // A custom feature: ask through our own API
    "nfc": async () => {
      try { await new (window as any).NDEFReader().scan(); return "granted"; } catch { return "denied"; }
    },
  },
});

// From a click handler only
const state = await permissions().request("camera");
```

## Sık yapılan hatalar

- Sayfa yüklenirken istemek: tarayıcılar kullanıcı eylemi olmayan istemleri yok sayar ya da cezalandırır.
- İzni bir kategoriye bağlayıp onay bannerını hiç göstermemek: istek sonsuza dek `"blocked"` kalır.
- Çalışırken yeniden yapılandırmak: önbellekteki durumlar düşer ve yeniden sorgulanır.
