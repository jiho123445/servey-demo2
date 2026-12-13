# 정리수납 교육 만족도 조사

가족센터 정리수납 교육이 끝난 뒤 이용자가 휴대폰으로 답하는 만족도 조사 웹앱입니다.

- 설문 화면: `내 주소/?c=회차번호` (담당자 화면에서 링크를 복사해 카톡으로 보내요)
- 관리 화면: `내 주소/admin` (담당자 이메일·비밀번호로 로그인)

## 올리는 순서
1. 이 폴더 **안의 파일들**을 GitHub 저장소에 올려요.
2. Firebase에서 Firestore, 로그인(이메일/비밀번호)을 켜고 보안 규칙을 붙여요.
3. Vercel에서 저장소를 가져오고, 환경변수 6개를 넣은 뒤 Deploy를 눌러요.

## 환경변수 6개
```
VITE_FIREBASE_API_KEY=
VITE_FIREBASE_AUTH_DOMAIN=
VITE_FIREBASE_PROJECT_ID=
VITE_FIREBASE_STORAGE_BUCKET=
VITE_FIREBASE_MESSAGING_SENDER_ID=
VITE_FIREBASE_APP_ID=
```

## 문항 바꾸기
`src/questions.js` 파일 하나만 고치면 설문·통계·보고서가 함께 바뀌어요.
