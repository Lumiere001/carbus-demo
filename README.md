# Carbus 둘러보기 (가상 데이터)

CCC 광주지구 수련회의 **참석 신청·차량 배정**을 관리하는 웹 서비스 Carbus의 화면을, 로그인 없이 눌러 볼 수 있게 옮긴 정적 모형입니다.

- 실제 서비스: carbus-web.vercel.app — 개인정보가 있어 로그인한 운영진만 볼 수 있습니다.
- 실제 코드: [github.com/Lumiere001/carbus-web](https://github.com/Lumiere001/carbus-web) (Next.js · Supabase · Tailwind)

## 데이터는 모두 가짜입니다

- 사람 300명(12개 캠퍼스)은 `data.js`가 고정 시드(`20261208`)로 브라우저 안에서 만듭니다. 열 때마다 같은 사람이 나옵니다.
- 이름은 「가나다」 음절을 조합한 가상 이름입니다. 전화번호·이메일은 없습니다.
- 캠퍼스·운행편·지구 이름만 공개 저장소의 마이그레이션 시드에서 가져왔습니다.
- 서버·외부 요청·분석 도구가 없습니다. 화면에서 바꾼 내용은 메모리에만 있고, 새로고침하면 처음 상태로 돌아갑니다.

## 화면

| 화면 | 주소 | 따라 만든 실제 코드 |
|---|---|---|
| 운영 현황 (총단) | `#/admin` | `app/admin/(protected)/e/[eventId]/page.tsx`, `components/admin/bus-occupancy.tsx` 등 |
| 전체 명단 (총단) | `#/admin/registrations` | `components/admin/registrations-panel.tsx` |
| 자동 배차 (총단) | `#/admin/batch` | `components/admin/batch-panel.tsx`, `lib/batch/engine.ts` |
| 호차·탑승자 (총단) | `#/admin/buses` | `components/admin/buses-panel.tsx` |
| 순장·순원 명단 (임역원) | `#/campus` | `app/campus/page.tsx`, `components/campus/registration-grid*` |
| 배정 호차 조회 (임역원) | `#/campus/buses` | `app/campus/buses/page.tsx`, `components/attendance/*` |

자동 배차는 실제 엔진 규칙을 줄여 옮겼습니다: 차량순장·고정 탑승자 먼저 고정 → 차량순장 캠퍼스 우선 → 캠퍼스 큰 순으로 남는 자리가 가장 적은 호차에 통째로 → 안 들어가면 나눠 담되 1명 조각은 만들지 않음 → 보조석 → 미배정.
처음 상태는 「마지막 배차 뒤에 신청 12명이 더 들어온」 상황이라, 자동 배차 화면에서 **배차 실행**을 누르면 미배정이 0이 되는 것을 볼 수 있습니다.

메뉴의 흐린 항목은 실제 서비스에만 있는 화면입니다. 화면 사진은 `docs-screens/`에 있습니다.

## 열어 보기

`index.html`을 브라우저로 열면 됩니다. 빌드 과정이 없습니다.

```sh
node check.js   # 가상 데이터·배차 엔진 자체 점검
```

## GitHub Pages로 게시

```sh
gh repo create <계정>/carbus-demo --public --source . --push
gh api -X POST repos/<계정>/carbus-demo/pages -f "source[branch]=main" -f "source[path]=/"
```

몇 분 뒤 `https://<계정>.github.io/carbus-demo/`에서 열립니다. 저장소 설정 → Pages에서 `main` 브랜치의 `/ (root)`를 골라도 같습니다.
