# 마루 프런트엔드 아키텍처

`frontend/`는 React, TypeScript, Vite로 구현하는 마루 제품 웹 앱이다. 이 문서는 코드의 배치와 이름, 작업 공간 데이터와 저장, 앱 설정의 기준이다. 제품 용어와 동작은 [PROJECT.md](../PROJECT.md)를 기준으로 한다.

## 코드를 배치하는 기준

- **제품 개념으로 묶는다.** 같은 기능을 바꿀 때 함께 보는 화면, 입력 로직, 스타일을 가까이 둔다. 예를 들어 둘러싼 범위, 원본 좌표 계산, 조각 미리보기는 조각 꺼내기(cutout) 기능에 함께 둘 수 있다.
- **규칙을 사용하는 범위에 둔다.** 고른 범위에서 조각을 꺼내는 동작은 cutout 기능에 두고, 어느 객체에나 적용되는 배치·이동·연결 규칙은 작업 공간에서 관리한다. 둘 이상의 기능이 같은 포인터 처리 등을 실제로 공유할 때 공통 모듈로 옮긴다.
- **화면·제품 규칙·외부 연동의 책임을 구분한다.** 화면 코드는 입력과 표시를 연결하고, 작업 공간 모델은 객체와 관계를 바꾸는 규칙을 맡는다. 브라우저 저장소나 서버 API에 맞춘 변환은 연동 코드가 맡는다. 조작 중인 미리보기 상태는 해당 기능 가까이 두고, 다시 열었을 때 복원할 데이터는 작업 공간에서 관리한다.

### 원본 표시와 작업 공간 배치

- `workspace/item/sourceItem.ts`는 작업면에 놓인 원본의 ID, 이름, 종류와 위치를 정의한다. `createBrowserTabSourceItem.ts`는 공유한 브라우저 탭을 놓을 위치를 정하고 원본 Item을 만든다. `workspace/persistence/temporarySourceStorage.ts`는 임시 원본 기록을 브라우저에 저장하고 복원한다.
- `source/browser-tab/`은 브라우저 탭의 공유를 시작하고 스트림의 수명을 관리한다. `workspace/source-ui/`의 `SourceImportMenu`는 공유를 요청하고 성공한 원본의 ID를 `Workspace`에 돌려준다. `Workspace`는 그 원본의 자리를 정하고 저장한 뒤 창을 연다.
- `workspace/Workspace.tsx`는 작업면을 표시하고 가져오기 메뉴와 원본 창을 연결한다. 작업면의 보기 위치와 배율을 관리하고, 확대와 이동 입력에서 `navigateWorkspace.ts`의 `zoomViewAtPoint`와 `moveViewBy`를 호출한다. `navigateWorkspace.ts`는 작업면 좌표와 화면 좌표 사이도 변환한다.
- `workspace/source-ui/`의 `SourceButton`은 작업면의 원본 자리에 이름과 공유 상태를 표시하고, 좌클릭으로 원본을 열거나 우클릭 메뉴에서 자리를 제거하게 한다. `source-window/`의 `SourceViewerAdapter`는 열린 원본 기록과 공유 상태에 따라 영상이나 종료 기록을 `SourceViewer`에 전달한다.

### 작업면과 원본에서 그리기

- `workspace/line/`은 작업면과 원본이 함께 쓰는 선 입력, 보정, 고리 판정과 표시를 둔다. `Workspace`와 `SourceVideoPreview`는 그릴 수 있는 화면 영역과 화면 좌표를 각 화면의 내용 좌표로 바꾸는 함수를 `useDrawLine`에 넘긴다. 공유 영상에서는 여백을 뺀 영상의 보이는 영역을 기준으로 삼는다.
- 고리는 획을 시작할 때 정한 영역의 짧은 변을 단위로 판정한다. 가로와 세로에 같은 단위를 쓰므로 화면 비율이 달라져도 획의 모양이 달라지지 않는다. 클릭과 그리기를 구분하는 이동 거리는 두 화면에서 같은 화면 픽셀 기준을 쓴다.
- `LinePreview`는 그리는 동안의 선과 닫힌 윤곽 목록을 표시한다. 영상에서는 선과 영상에 같은 확대·이동을 적용한다. 닫힌 윤곽을 받은 작업면과 영상 미리보기는 `captureRegion.ts`로 화면을 잘라 투명 PNG를 만든다. `captureWorkspace.ts`는 작업면 배경과 선택 범위에 닿는 객체를 화면과 같은 모양으로 합성한다.
- `Workspace`는 내려놓기 전의 조각과 미리보기를 보관하고, `item/cutout.ts`의 `findCutoutAtPoint`로 집을 조각을 고른다. `item/dragImage.ts`는 조각과 기존 이미지 Item이 포인터를 따라가는 동안의 입력과 표시를 연결한다. `Workspace`가 작업면에 놓인 위치를 작업 공간 좌표로 변환하면, `item/imageItems.ts`는 `createImageItem.ts`로 새 Item을 만들거나 기존 Item의 위치를 갱신하고 저장한다.

## 작업 공간 데이터와 저장

초기 구현의 저장 범위는 확정된 작업 공간 상태를 브라우저에 저장하고 새로고침 후 복원하는 데까지다. 확정 상태를 별도로 표현해 두면 백엔드를 연결할 때도 같은 데이터를 사용할 수 있다.

- **복원할 작업 공간 데이터와 조작 중 상태의 수명을 구분한다.** 객체 ID, 배치, 연결, 출처는 저장 가능한 데이터로 표현한다. 원본과 캔버스에 내려놓은 조각은 객체 ID로 연결하고, 캔버스에 놓는 동작은 배치 정보를 추가한다. 그리는 중인 획, 드래그 미리보기, 브라우저 API로 얻은 공유 스트림은 사용하는 기능에서 관리한다.
- **작업 공간 기록과 첨부 데이터의 역할을 구분한다.** 객체의 내용과 관계를 설명하는 기록에는 필요한 첨부의 ID를 둔다. 꺼낸 이미지처럼 별도로 읽고 쓸 수 있는 데이터는 그 ID로 연결한다. 조각의 내용과 화면에 놓인 배치도 각각의 책임으로 다룬다.
- **작업 공간 변경 규칙은 다루는 제품 개념 가까이에 둔다.** 객체를 만들고 배치하는 규칙은 `item/`에 둔다. 배치나 관계처럼 함께 적용해야 하는 변경은 일반 TypeScript 데이터와 함수로 표현해 화면과 저장 구현 양쪽에서 쓸 수 있게 한다.
- **저장 구현은 `persistence/`에 둔다.** `loadWorkspace`, `saveWorkspace`처럼 확정된 작업 공간 상태를 읽고 쓰는 기능에서 브라우저 저장소 접근과 저장 형식 변환을 맡는다. 작업 공간을 변경하는 코드는 어떤 저장소를 쓰는지에 의존하지 않는다.
- **이미지 Item과 첨부는 함께 저장한다.** `imageItemStorage.ts`는 IndexedDB에 이미지 Item과 PNG를 한 트랜잭션으로 쓰고, 첨부 크기로 저장량을 집계한다. 기존 임시 원본 자리는 기존 브라우저 저장 형식으로 읽는다.
- **공유와 호환 규칙은 필요한 시점에 추가한다.** 프런트와 백엔드가 실제로 함께 쓰는 API 계약이 생기면 그 계약을 공유할 위치를 정한다. 보존해야 할 작업 공간의 저장 형식이 바뀔 때는 형식 버전과 이전 데이터를 읽는 변환을 함께 관리한다.

### 변경을 확정하고 저장하는 시점

1. **조작 중에는 화면에서 바로 반응한다.** 포인터가 움직일 때 획이나 끌고 있는 객체의 미리보기를 갱신한다. 조각으로 꺼낼 범위를 고르면 그 범위와 미리보기를 조작 상태로 두고, 끌기를 취소하면 다시 집을 수 있게 한다.
2. **사용자 동작이 확정되면 모델을 바꾸고 브라우저에 저장한다.** 꺼낸 조각을 내려놓을 때 객체와 출처, 배치를 함께 기록한다. 이미 놓인 객체를 옮길 때는 배치를 갱신한다.

서버 전송은 백엔드를 연결할 때 저장 연동 코드에 추가한다. 그때 확정된 변경을 짧은 간격으로 모아 보내는 방식을 검토하고, 전송 주기와 전체 상태 또는 변경분을 보낼지 결정한다.

## 폴더와 파일 이름

**파일 이름과 내용에서 맡은 역할이 드러나게 작성한다.** 역할을 설명하는 데 필요한 길이는 허용한다. 한 역할을 이해하려면 함께 읽어야 하는 코드는 한 파일에 둔다. 파일을 나눌 때는 각 파일이 맡을 책임을 이름으로 설명할 수 있는지 본다.

| 대상 | 기본 규칙 | 예시 |
| --- | --- | --- |
| 폴더 | 다루는 제품 개념을 명사형으로 쓰고, 여러 단어는 하이픈으로 잇는다. | `workspace/`, `line/`, `source-window/` |
| React 컴포넌트 파일 | 화면에 표시하는 대상의 이름을 명사형 PascalCase로 쓴다. JSX를 쓰는 파일은 `.tsx`를 사용한다. | `LinePreview.tsx` |
| 일반 TypeScript 파일 | 행동을 구현하는 파일은 동사와 대상을 camelCase로 쓴다. 도메인 전체에 가하는 행동은 해당 도메인 폴더에 직접 둔다. 데이터만 정의하는 파일은 그 데이터의 이름을 쓴다. | `workspace/navigateWorkspace.ts`, `line/smoothLine.ts` |
| React 훅이 있는 파일 | 파일 이름은 다루는 데이터나 행동을 드러낸다. 훅 함수 이름은 `use`로 시작한다. | `line/drawLine.ts`, `item/dragImage.ts`, `item/imageItems.ts` |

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
