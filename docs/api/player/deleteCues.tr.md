`deleteCues(track, indexes)`, verilen sıralardaki ipuçları olmayan bir parça döndürür. Kalan ipuçları sırasını ve alanlarını korur.

## Ne zaman kullanılır

- Bir düzenleyicide seçili satırlar için Delete tuşu ya da çöp düğmesi.
- Sıraya göre ayıkladığınız boş ya da ses ipuçlarından bir parçayı temizlemek.
- Bir koşula göre silmek için `track.cues.filter(...)` aynı kadar kısadır.

## Parametreler

- `track`: bir `CueTrack`.
- `indexes`: atılacak konumlar, her sırada, tekrarlı olabilir. Olmayan konumlar yok sayılır.

## Dönüş değeri

Yeni bir `CueTrack`. Sıralar verdiğiniz parçaya aittir ve hepsi bir anda uygulanır; sondan başlayarak silmeniz gerekmez. Diğer parça alanları (`meta`, `chapters`, `lang`…) korunur.

## Örnek

```tsx
import { deleteCues } from "march/player";

const track = { cues: [
  { start: 0, end: 1, text: "keep" },
  { start: 2, end: 3, text: "[noise]" },
  { start: 4, end: 5, text: "keep too" },
  { start: 6, end: 7, text: "" },
] };

const drop = track.cues.flatMap((c, i) => (!c.text || c.text.startsWith("[") ? [i] : []));
const clean = deleteCues(track, drop); // two cues left
```

## Sık yapılan hatalar

- Eskimiş sıralarla tek tek silmek: hepsini tek çağrıda verin.
- `id` değerlerinin yeniden numaralanmasını beklemek: kimliklere dokunulmaz.
