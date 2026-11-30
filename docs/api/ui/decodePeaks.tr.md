`decodePeaks(url, count?)` bir ses dosyasını indirir, tarayıcıda çözer ve bir dalga biçiminin ihtiyaç duyduğu
sayılara indirger: 0 ile 1 arasında `count` tane tepe yüksekliği ve dosyanın saniye cinsinden süresi. `Waveform`'a
`src` verdiğinde içeride yapılan budur. Tepeleri henüz çizmeden almak istediğinde kendin çağır; örneğin yükleme
sırasında sesli mesajın yanına kaydet, sonraki görünümler `peaks` verip indirmeyi atlasın.

## Parametreler

- `url` — ses dosyasının adresi. `fetch` ile alınır; aynı kökenden olmalı ya da CORS ile sunulmalıdır. Tarayıcının
  çözebildiği her biçim olur (çoğu tarayıcıda MP3, AAC/M4A, Ogg/Opus, WAV, FLAC).
- `count` — kaç tepe hesaplanacağı. Varsayılan `1024`. Waveform bunları çizdiği çubuk sayısına yeniden örnekler; 1024
  her genişliğe yeter, daha az saklamak için küçült.

## Dönüş değeri

Bir `Promise<{ peaks: Float32Array; duration: number }>`. Her tepe, dosyanın kendi dilimindeki en yüksek mutlak
örnektir (tüm kanallar üzerinden); sonra dizinin tamamı en yüksek tepe tam 1 olacak biçimde ölçeklenir (sessiz dosya
sıfır kalır). Tarayıcıda `OfflineAudioContext` ya da `fetch` yoksa `Error("unsupported")`, başarısız yanıtta
`Error("HTTP 404")` vb., bozuk dosyada çözücünün hatasıyla reddedilir.

## Nasıl çalışır

Çözme bir `OfflineAudioContext` ile yapılır: kullanıcı hareketi gerekmez, hiçbir şey çalmaz, ortak AudioContext'e
dokunmaz. Sonuçlar sayfa açık kaldıkça `count` ve adres başına önbelleğe alınır; eşzamanlı çağrılar tek indirmeyi
paylaşır. Başarısız deneme önbellekten silinir, sonraki çağrı yeniden dener.

## Örnek

```ts
import { decodePeaks } from "march/ui";

async function attachVoice(file: File, upload: (f: File) => Promise<string>) {
  const url = await upload(file);
  // 200 numbers are plenty for a chat bubble; store them with the message
  const { peaks, duration } = await decodePeaks(url, 200);
  return { url, duration, peaks: Array.from(peaks, (p) => Math.round(p * 100) / 100) };
}
```

## Sık yapılan hatalar

- Çok uzun dosyaları çözmek: dosyanın tamamı önce belleğe çözülür. Saatlik kayıtlarda tepeleri sunucuda hesapla ve
  Waveform'a `peaks` ver.
- CORS başlığı olmayan başka kökenli bir adresle çağırmak: istek başarısız olur, söz reddedilir.
- Mutlak ses yüksekliği beklemek: tepeler oranlanmıştır; sessiz ve yüksek bir dosya aynı boyda görünür.
