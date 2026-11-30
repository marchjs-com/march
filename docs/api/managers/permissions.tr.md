`permissions()`, izin yöneticisinin örneğini döndürür. Kamera, konum ya da bildirim gibi tarayıcı özellikleri, kullanıcının
verdiği, reddettiği ya da henüz karar vermediği bir iznin arkasındadır. Bu yönetici her birini bağlayabileceğin tepkisel bir
duruma çevirir ve hepsi için tek bir `request()` akışı sunar; böylece arayüzün doğru şeyi gösterebilir ("Kamerayı aç"
düğmesi, "Tarayıcı ayarlarından engellenmiş" ipucu) ve her özellik için ayrı tarayıcı API'si çağırmazsın.

## Ne zaman kullanılır

- Bir özelliğin durumunu arayüzde göstermek ve kullanıcı tarayıcı ayarlarında değiştirince tepki vermek.
- İzni düzgün istemek: bir tıklamadan, istersen önce kendi açıklamanla, ve yalnızca onaydan sonra.
- Bir özellik yöneticisi zaten yapıyor: `notifications().request()` buradan geçer.
- Tek seferlik doğrudan erişim (`navigator.geolocation...`) için gerekmez.

## Nasıl çalışır

`state(name)` tepkiseldir. Bir ad için ilk okuma sinyalini oluşturur (başlangıçta `"prompt"`; tarayıcıda özellik yoksa
`"unsupported"`) ve arka planda tarayıcının Permissions API'sini sorgular. Sonradan tarayıcı site ayarlarında yapılan
değişiklikler durum nesnesinin change olayıyla gelir; `refresh(name)` elle yeniden sorgular. Permissions API'nin
yanıtlamadığı yerde (bazı tarayıcılarda bazı adlar) yönetici `"prompt"` tutar, bildirimlerde `Notification.permission`
okunur.

`request(name, opts?)`, bir `RequestResult` ile sonuçlanır: bir durum (`"granted"`, `"denied"`, `"prompt"`,
`"unsupported"`) ya da `"blocked"`. Sırayla:

1. `"unsupported"` özellikler hemen döner.
2. Yapılandırma bu izni bir onay kategorisine bağlamışsa (`consent: { geolocation: "preferences" }`) ve kullanıcı o
   kategoriyi onaylamamışsa hiçbir şey sorulmaz, sonuç `"blocked"` olur.
3. `"granted"` anında döner; zaten süren bir istek varsa mevcut durum döner.
4. Durum `"prompt"` iken önce `opts.rationale()` (kendi pencerene, true ya da false) çalışır; `false` tarayıcı istemi
   olmadan `"blocked"` verir.
5. Özelliğin yerleşik akışı (ya da `config.requesters`'tan özel biri) çalışır; son durum, tarayıcı söyleyebiliyorsa
   tarayıcıdan geri okunur.

Yerleşik akışlar: `geolocation`, `notifications`, `camera`, `microphone`, `clipboard-read`, `clipboard-write`,
`persistent-storage`, `screen-wake-lock` ve `midi`. Kamera ve mikrofon cihazı açıp izleri tekrar durdurur.

## Üyeler

`state(name)`, `supported(name)`, `consented(name)` (onay yapılandırılmamışsa true), `allowed(name)` (izin verilmiş ve
onaylı: uygulama şimdi kullanabilir), `pending(name)` (bir istek kullanıcıyı bekliyor, tepkisel), `request(name, opts?)`,
`refresh(name)`. Olaylar: `permission:change` (`{ name, state }`), `permission:request`, `permission:result`.

## Örnek

```tsx
import { permissions, configurePermissions } from "march/managers";

configurePermissions({ consent: { geolocation: "preferences" } });

export function LocateMe() {
  const p = permissions();
  return (
    <>
      <If when={() => p.state("geolocation") === "denied"}>
        <p>Location is blocked. Allow it in your browser's site settings.</p>
      </If>
      <button
        disabled={p.pending("geolocation")}
        on:click={() => p.request("geolocation", { rationale: () => confirm("We use your location to find shops near you.") })}
      >
        Use my location
      </button>
    </>
  );
}
```

## Sık yapılan hatalar

- `request()`'i yüklemede çağırmak: tarayıcılar kullanıcı eylemi olmayan istemleri yok sayar.
- `"blocked"`'ı tarayıcının reddi sanmak: isteği onayın ya da senin açıklamanın durdurduğu anlamına gelir.
- Onay gerektiren bir özelliği kullanmadan önce yalnızca `state()`'e bakmak: `allowed()` kullan.
