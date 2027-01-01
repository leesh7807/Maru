# 마루 프런트엔드 아키텍처

`frontend/`는 React, TypeScript, Vite로 구현하는 마루 제품 웹 앱이다. 이 문서는 코드의 배치와 이름, 작업 공간 데이터와 저장, 앱 설정의 기준이다. 제품 용어와 동작은 [PROJECT.md](../PROJECT.md)를 기준으로 한다.

## 코드를 배치하는 기준

- **제품 개념으로 묶는다.** `drawing/`은 그리기 도구, `image/`는 픽셀 처리, `source/`는 원본을 가져오고 여는 화면을 맡는다. `workspace/item/`은 작업 공간에 놓인 객체를 맡는다. 각 폴더 밖에서는 `index.ts`가 공개한 코드와 타입을 사용한다.
- **작업 공간과 독립 도메인의 접점은 어댑터에 둔다.** `workspace/adapters/`의 어댑터는 그리기 입력과 표시, 원본 창, 확정 시 이미지 처리를 작업 공간에 연결한다. `Workspace`는 입력을 조율하고 현재 화면과 임시 조각을 관리한다.
- **화면·제품 규칙·외부 연동의 책임을 구분한다.** 화면 코드는 입력과 표시를 연결하고, 작업 공간 모델은 객체와 관계를 바꾸는 규칙을 맡는다. 브라우저 저장소나 서버 API에 맞춘 변환은 연동 코드가 맡는다. 조작 중인 미리보기 상태는 해당 기능 가까이 두고, 다시 열었을 때 복원할 데이터는 작업 공간에서 관리한다.

### 원본 표시와 작업 공간 배치

- `workspace/item/model/item.ts`는 `kind`로 이미지와 원본을 구분하는 `Item`을 정의한다. `workspace/item/index.ts`가 공개하는 `useItems`로 목록을 읽고 생성·이동·삭제를 요청한다. 공유한 브라우저 탭의 자리를 만들 때는 `createBrowserTabSourceItem.ts`를 쓴다.
- `source/browser-tab/`은 브라우저 탭의 공유를 시작하고 스트림의 수명을 관리한다. `sourceAdapter.tsx`는 공유 상태에 맞춰 `source/window/`의 원본 창과 영상 미리보기를 연결한다. `Workspace`는 공유에 성공한 원본의 ID로 자리를 만들고, `sourceAdapter`로 원본을 연다.
- `workspace/Workspace.tsx`는 작업면을 표시하고 가져오기 메뉴와 원본 창을 연결한다. 작업면의 보기 위치와 배율을 관리하고, 확대와 이동 입력에서 `navigateWorkspace.ts`의 `zoomViewAtPoint`와 `moveViewBy`를 호출한다. `navigateWorkspace.ts`는 작업면 좌표와 화면 좌표 사이도 변환한다.
- `workspace/source-ui/`에는 작업면의 원본 버튼과 가져오기 메뉴를 둔다. 영상 재생과 확대·이동은 `source/window/`에 두고, 영상 위의 그리기 입력과 조각 선택은 `sourceAdapter`에서 연결한다.
- `workspace/item/ItemMenu.tsx`는 놓인 Item의 우클릭을 처리하고 공통 삭제 메뉴를 표시한다. `Workspace`는 메뉴와 `Delete` 입력에서 `useItems`가 제공하는 `removeItem(id)`를 호출한다. 원본 삭제가 완료되면 `sourceAdapter`로 공유를 종료하고 열린 창을 닫는다.

### 작업면과 원본에서 그리기

- `drawing/model/line.ts`는 선과 종료 결과를 정의한다. `drawingTool.ts`는 시작·연장·종료·취소를 제공하고, 종료할 때 그린 선과 닫힌 윤곽을 돌려준다. 선 보정과 고리 판정은 `drawing/` 안에서 처리한다.
- 고리는 획을 시작할 때 정한 영역의 짧은 변을 단위로 판정한다. 가로와 세로에 같은 단위를 쓰므로 화면 비율이 달라져도 획의 모양이 달라지지 않는다. 클릭과 그리기를 구분하는 이동 거리는 두 화면에서 같은 화면 픽셀 기준을 쓴다.
- 작업면과 원본 창은 `drawingAdapter.tsx`에 각자의 그리기 영역과 좌표 변환을 넘긴다. 어댑터는 도구의 입력 동작과 `DrawingOverlay`를 제공하고, 종료 결과로 그린 선과 윤곽을 돌려준다. 영상에서는 오버레이와 프레임에 같은 확대·이동을 적용한다.
- 원본 창 바깥에서 작업면의 선 그리기가 시작되면 `Workspace`가 `sourceAdapter`로 창을 닫는다. 작업면의 그리기 도구가 이미 받은 포인터 입력을 이어받는다.
- 고리가 닫히면 `Workspace` 또는 `sourceAdapter`가 `workspace/cutout.ts`에 윤곽과 픽셀을 읽는 함수를 넘긴다. 작업면은 `captureWorkspace.ts`를 통해 DOM을 캡처하고, 원본 영상은 그 시점의 프레임을 바로 읽는다. `cutout.ts`는 `image/`의 `clipPixels`에 같은 좌표계의 원본 범위와 윤곽, 자를 범위를 넘긴다. 점선은 윤곽을 표시하고, 드래그 미리보기에는 윤곽 바깥이 투명한 캔버스를 쓴다.
- `Workspace`는 `workspace/model/cutout.ts`의 `PendingCutout` 하나를 보관한다. 새 선이 시작되면 지난 임시 조각을 지운다. 제자리 우클릭 또는 작업면에 유효하게 내려놓는 입력에서 `Workspace`가 `imageAdapter.ts`로 PNG를 인코딩하고, 배치와 출처를 넘겨 이미지 Item을 생성한다. 끌기를 취소하거나 저장에 실패하면 점선으로 다시 집을 수 있다. 원본 위에서 제자리 우클릭으로 저장했을 때는 원본 창을 접는다. 이미 놓인 이미지를 다시 끌면 같은 Item의 배치를 갱신한다.

## 작업 공간 데이터와 저장

초기 구현의 저장 범위는 확정된 작업 공간 상태를 브라우저에 저장하고 새로고침 후 복원하는 데까지다. 확정 상태를 별도로 표현해 두면 백엔드를 연결할 때도 같은 데이터를 사용할 수 있다.

- **복원할 작업 공간 데이터와 조작 중 상태의 수명을 구분한다.** 객체 ID, 배치, 연결, 출처는 저장 가능한 데이터로 표현한다. 원본과 캔버스에 내려놓은 조각은 객체 ID로 연결하고, 캔버스에 놓는 동작은 배치 정보를 추가한다. 그리는 중인 획, 드래그 미리보기, 브라우저 API로 얻은 공유 스트림은 사용하는 기능에서 관리한다.
- **작업 공간 기록과 첨부 데이터의 역할을 구분한다.** 객체의 내용과 관계를 설명하는 기록에는 필요한 첨부의 ID를 둔다. 꺼낸 이미지처럼 별도로 읽고 쓸 수 있는 데이터는 그 ID로 연결한다. 조각의 내용과 화면에 놓인 배치도 각각의 책임으로 다룬다.
- **작업 공간 변경 규칙은 다루는 제품 개념 가까이에 둔다.** 객체를 만들고 배치하는 규칙은 `workspace/item/`에 둔다. 배치나 관계처럼 함께 적용해야 하는 변경은 일반 TypeScript 데이터와 함수로 표현해 화면과 저장 구현 양쪽에서 쓸 수 있게 한다.
- **저장 구현은 해당 도메인의 `persistence/`에 둔다.** `workspace/item/persistence/`는 브라우저 저장소 접근과 저장 형식 변환을 맡는다. 임시 원본 자리는 브라우저 저장 형식으로 읽고 쓰며 `SourceItem`으로 돌려준다.
- **이미지 Item과 첨부는 함께 저장한다.** `workspace/item/persistence/imageItemStorage.ts`는 IndexedDB에 이미지 Item과 PNG를 한 트랜잭션으로 쓰고, 첨부 크기로 저장량을 집계한다.
- **공유와 호환 규칙은 필요한 시점에 추가한다.** 프런트와 백엔드가 실제로 함께 쓰는 API 계약이 생기면 그 계약을 공유할 위치를 정한다. 보존해야 할 작업 공간의 저장 형식이 바뀔 때는 형식 버전과 이전 데이터를 읽는 변환을 함께 관리한다.

### 변경을 확정하고 저장하는 시점

1. **조작 중에는 화면에서 바로 반응한다.** 포인터가 움직일 때 획이나 끌고 있는 객체의 미리보기를 갱신한다. 조각으로 꺼낼 범위를 고르면 그 범위와 미리보기를 조작 상태로 두고, 끌기를 취소하면 다시 집을 수 있게 한다.
2. **사용자 동작이 확정되면 모델을 바꾸고 브라우저에 저장한다.** 제자리 우클릭 또는 작업면에 내려놓기로 조각을 확정하면 객체와 출처, 배치를 함께 기록한다. 이미 놓인 이미지 조각은 새 위치에 즉시 표시하고, 같은 Item의 연속 이동은 놓은 순서대로 저장한다. 마지막 저장이 실패하면 마지막으로 저장된 위치를 표시한다.

서버 전송은 백엔드를 연결할 때 저장 연동 코드에 추가한다. 그때 확정된 변경을 짧은 간격으로 모아 보내는 방식을 검토하고, 전송 주기와 전체 상태 또는 변경분을 보낼지 결정한다.

## 폴더와 파일 이름

**파일 이름과 내용에서 맡은 역할이 드러나게 작성한다.** 역할을 설명하는 데 필요한 길이는 허용한다. 한 역할을 이해하려면 함께 읽어야 하는 코드는 한 파일에 둔다. 파일을 나눌 때는 각 파일이 맡을 책임을 이름으로 설명할 수 있는지 본다.

| 대상 | 기본 규칙 | 예시 |
| --- | --- | --- |
| 폴더 | 다루는 제품 개념을 명사형으로 쓰고, 여러 단어는 하이픈으로 잇는다. 도메인 데이터는 `model/`에 둔다. | `drawing/model/`, `image/model/`, `workspace/item/model/` |
| React 컴포넌트 파일 | 화면에 표시하는 대상의 이름을 명사형 PascalCase로 쓴다. JSX를 쓰는 파일은 `.tsx`를 사용한다. | `DrawingOverlay.tsx` |
| 일반 TypeScript 파일 | 행동을 구현하는 파일은 동사와 대상을 camelCase로 쓴다. 도메인 전체에 가하는 행동은 해당 도메인 폴더에 직접 둔다. 모델 파일에는 데이터의 이름을 쓴다. | `workspace/navigateWorkspace.ts`, `image/clipPixels.ts`, `drawing/model/line.ts` |
| React 훅이 있는 파일 | 파일 이름은 다루는 데이터나 행동을 드러낸다. 훅 함수 이름은 `use`로 시작한다. | `drawing/drawingTool.ts`, `workspace/item/dragImage.ts` |
| 작업 공간 어댑터 파일 | 연결하는 대상의 이름 뒤에 `Adapter`를 붙인다. | `drawingAdapter.tsx`, `imageAdapter.ts`, `sourceAdapter.tsx` |

새 폴더는 독립된 책임이 생길 때 만든다.

## 함수·메서드와 매개변수 이름

- **함수와 메서드는 동작과 대상을 드러낸다.** `findObjectAtWorkspacePoint`는 작업 공간 좌표에서 객체를 찾고, `removeObjectAndConnections`는 객체와 그 연결을 함께 지운다. 호출하는 쪽에서 알아야 할 주요 결과나 상태 변경을 이름에 담는다.
- **매개변수는 값의 역할을 드러낸다.** 같은 점 타입이라도 `pointerPositionOnScreen`과 `dropPositionInWorkspace`는 의미가 다르다. 좌표계, 단위, 출발지와 목적지처럼 같은 타입 안에서 혼동하기 쉬운 차이는 이름에 드러낸다. 예를 들어 `dragThresholdInPixels`에는 단위까지 적는다.
- **호출부에서도 읽히게 한다.** 인수의 순서만으로 역할을 파악하기 어려우면 이름이 있는 옵션 객체를 쓸 수 있다. 예를 들어 `moveObject({ objectId, destinationInWorkspace })`는 어느 객체를 어디로 옮기는지 호출부에서 읽힌다.

## 진입점과 설정 파일

- Vite의 `index.html`에서 React를 시작하는 파일을 불러온다. `main.tsx`는 React를 붙이는 파일 이름의 예이고, 최상위 컴포넌트가 앱 화면을 조립한다. [Vite 진입점](https://vite.dev/guide/#index-html-and-project-root) · [React `createRoot`](https://react.dev/reference/react-dom/client/createRoot)
- 폴더에 외부에서 사용할 함수나 컴포넌트를 모아 보여줄 필요가 있으면 `index.ts`를 둘 수 있다. 공개할 이름을 명시하고, 같은 폴더 내부에서는 필요한 파일을 직접 가져온다. [모듈 공개 인터페이스](https://feature-sliced.design/docs/reference/public-api)
- `vite.config.ts`는 개발 서버와 빌드 설정을, `tsconfig.json`은 TypeScript 검사와 컴파일 옵션을 담는다. [Vite 설정](https://vite.dev/config/) · [TypeScript 설정](https://www.typescriptlang.org/docs/handbook/tsconfig-json.html)
- `package.json`은 의존성 범위와 실행 스크립트를 선언하고, npm의 `package-lock.json`은 설치에 사용할 의존성 버전을 기록한다. 지원 Node.js 범위는 `engines.node`로 선언할 수 있고, 실제 실행 버전은 개발 환경과 CI 설정에서 관리한다. [npm 패키지 설정](https://docs.npmjs.com/cli/v11/configuring-npm/package-json/#engines) · [npm 잠금 파일](https://docs.npmjs.com/cli/v11/configuring-npm/package-lock-json/)
