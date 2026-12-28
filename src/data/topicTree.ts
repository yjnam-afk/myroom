/**
 * 토픽 지도 계층 — 과목 → 영역 → 분류 → 토픽 → 하위 토픽.
 *
 * 2026-10-17 "토픽지도 마인드맵 하이라키가 아직 정밀해 보이지 않는다" — 예전 지도는 영역을 교재 CONTENTS
 * 순서 구간(topicClusters)으로 잘라, 관계없는 토픽이 한 영역에 섞이고(OS 「프로세스·인터럽트」에 PCB·
 * 멀티 쓰레드) 하위 토픽이 다른 영역 상위 아래로 끌려가 빈 영역·자리표가 남았다(DB 「회복·동시성 제어」).
 * 이제 토픽을 뜻으로 묶어 과목마다 영역(3~7) → 분류(영역마다 1~5)에 두고, 진짜 종속(종류·구성·기법·
 * 문제·해결·확장·발전)만 하위 토픽으로 단다. 과목 토픽은 모두 정확히 한 번 나온다
 * (`npx tsx scripts/check-topic-tree.ts`).
 *
 * 영역·분류 이름과 관계는 학습 길잡이로 만든 것이라 교재 용어가 아니다 — 답안·서브노트에 쓰지 않는다.
 * 토픽 제목이 바뀌면 여기 제목도 같이 고친다.
 */
export type TopicRel = "종류" | "구성·기법" | "문제·해결" | "확장·발전";
/**
 * at = 상위 토픽의 교재 표 속 이름(갈래의 잎) — 하위 토픽이 그 이름에 딸린 것이면 적는다. 지도가 그 잎 바로 아래에 하위 토픽을 그린다.
 * (2026-12-01 "유전 알고리즘은 진화학습이라는데 왜 따로 있지?" — 머신러닝 학습방법 표의 「진화 학습」 잎과 유전 알고리즘 칩이 한 화면 넘게 떨어져 있었다.)
 */
export type TreeKid = { t: string; rel: TopicRel; why: string; kids?: TreeKid[]; at?: string };
export type TreeItem = string | { t: string; kids: TreeKid[] };
export type TreeGroup = { name: string; items: TreeItem[] };
export type TreeArea = { name: string; groups: TreeGroup[] };

export const TOPIC_TREE: Record<string, TreeArea[]> = {
  CA: [
    { name: "CPU·명령어", groups: [
      { name: "명령어 처리", items: [
        "CPU 처리과정",
        "CISC vs RISC",
      ] },
      { name: "명령어 병렬처리", items: [
        { t: "Pipeline(파이프라인)", kids: [
          { t: "Pipeline Hazard", rel: "문제·해결", why: "명령어 의존성 충돌" },
        ] },
      ] },
    ] },
    { name: "메모리·캐시", groups: [
      { name: "주기억장치", items: [
        "MMU(Memory Management Unit)",
        "메모리 인터리빙(Interleaving)",
        "메모리 단편화(Fragmentation)",
      ] },
      { name: "캐시 메모리", items: [
        "캐시(Cache) 메모리의 사상 방식(Mapping Scheme)",
        "캐시메모리의 쓰기정책(Write Policy)",
        "캐시 플러시(Cache Flush)",
        { t: "캐시 일관성(Cache Coherence)", kids: [
          { t: "MESI", rel: "구성·기법", why: "4상태 일관성 프로토콜" },
        ] },
      ] },
      // 2026-11-29 전체 검수 — 프로세서와 메모리의 속도 격차라 「입출력·인터페이스」가 아니라 메모리 쪽이다
      { name: "메모리 병목", items: [
        "메모리 월(Memory Wall)",
      ] },
    ] },
    { name: "입출력·인터페이스", groups: [
      { name: "입출력 전송", items: [
        "DMA(Direct Memory Access)",
      ] },
      { name: "주변장치 통신", items: [
        "I2C(Inter Integrated Circuit)와 SPI(Serial Peripheral Interface)",
      ] },
      { name: "메모리 인터커넥트", items: [
        "CXL(Compute Express Link) 3.0",
      ] },
    ] },
    { name: "고가용성·결함허용", groups: [
      { name: "시스템 신뢰성", items: [
        { t: "결함허용 컴퓨터(FTS)", kids: [
          { t: "워치독 타이머(WDT, Watchdog timer)", rel: "구성·기법", why: "오작동 감시·리셋" },
        ] },
        "HA(High Availability)",
      ] },
      { name: "저장장치 다중화", items: [
        { t: "RAID (Redundant Array of Independent Disks)", kids: [
          { t: "이레이저 코딩(erasure coding)", rel: "확장·발전", why: "패리티 일반화·분산" },
        ] },
      ] },
    ] },
    { name: "AI 반도체", groups: [
      { name: "AI 연산 칩", items: [
        { t: "지능형 반도체", kids: [
          { t: "TPU (Tensor Processing Unit)", rel: "종류", why: "AI 행렬연산 전용칩" },
          { t: "PIM(Processing in Memory)", rel: "종류", why: "메모리 안 연산 반도체" },
        ] },
      ] },
    ] },
  ],
  OS: [
    { name: "커널·시스템 구조", groups: [
      { name: "커널 구조", items: [
        "커널(Kernel)",
        "CPU Ring Level",
      ] },
      { name: "커널 진입", items: [
        "인터럽트(Interrupt)",
      ] },
    ] },
    { name: "프로세스 관리", groups: [
      { name: "프로세스 구조", items: [
        "프로세스 상태 전이도",
        "PCB(Process Control Block)",
        "문맥교환(Context Switching)",
      ] },
      { name: "스레드", items: [
        "프로세스(Process)와 스레드(Thread) 비교",
        "멀티 쓰레드(Multi-Thread)",
      ] },
      { name: "CPU 스케줄링", items: [
        "스케줄러(Scheduler)",
        { t: "CPU 스케줄링(CPU Scheduling)", kids: [
          { t: "기한부(Deadline) 스케줄링", rel: "종류", why: "마감 기한 기반 실시간" },
          { t: "기아(Starvation)", rel: "문제·해결", why: "낮은 우선순위 무한대기" },
        ] },
      ] },
    ] },
    { name: "동기화·교착상태", groups: [
      { name: "프로세스 간 통신", items: [
        "프로세스간 통신(IPC)",
      ] },
      { name: "상호배제·동기화", items: [
        { t: "경쟁조건(Race Condition) 해결 방안", kids: [
          { t: "세마포어(Semaphore)", rel: "문제·해결", why: "상호배제 동기화 기법", kids: [
            { t: "우선순위 역전(Priority Inversion) 현상", rel: "문제·해결", why: "자원 점유로 순위 역전" },
          ] },
        ] },
      ] },
      { name: "교착상태", items: [
        { t: "교착상태(Deadlock)", kids: [
          { t: "자원할당 그래프(Resource Allocation Graph)", rel: "문제·해결", why: "사이클로 교착 탐지" },
          { t: "Banker's 알고리즘(은행가 알고리즘)", rel: "문제·해결", why: "안정상태 검사로 회피" },
        ] },
      ] },
    ] },
    { name: "메모리 관리", groups: [
      { name: "기억장치 구조", items: [
        "기억장치 계층 구조 (Memory Hierarchy)",
        "지역성(Locality)",
      ] },
      { name: "가상메모리", items: [
        { t: "가상메모리 관리기법", kids: [
          { t: "가상메모리의 페이징과 세그멘테이션", rel: "구성·기법", why: "고정·가변 블록 분할", kids: [
            { t: "직접 사상과 연관 사상 페이징 기법", rel: "구성·기법", why: "페이징 주소 변환" },
          ] },
          { t: "페이지 교체 알고리즘(Paging Replacement Algorithm)", rel: "구성·기법", why: "부재 시 교체 대상 선정", kids: [
            { t: "Belady's Anomaly(FIFO 이상현상)", rel: "문제·해결", why: "FIFO 프레임 증가 역효과" },
          ] },
          { t: "단편화(Fragmentation)", rel: "문제·해결", why: "할당 후 낭비 공간" },
          { t: "스레싱(Thrashing)", rel: "문제·해결", why: "과도한 페이지 교체" },
        ] },
      ] },
    ] },
    { name: "저장장치·파일", groups: [
      { name: "디스크 관리", items: [
        "디스크 스케줄링(Disk Scheduling)",
      ] },
      { name: "파일 시스템", items: [
        { t: "파일 시스템(유닉스 파일시스템)", kids: [
          { t: "유닉스의 inode", rel: "구성·기법", why: "파일 메타데이터 구조" },
        ] },
      ] },
    ] },
  ],
  SE: [
    { name: "방법론·DevOps", groups: [
      { name: "개발 방법론", items: [
        { t: "소프트웨어 개발 방법론", kids: [
          { t: "테일러링 (Tailoring)", rel: "구성·기법", why: "방법론을 프로젝트에 맞춤" },
          { t: "AI-DLC(AI-Driven SDLC)", rel: "종류", why: "AI 주도형 개발방법론" },
          // 2026-11-29 전체 검수 — 교재 「개발 방법론 유형 상세」 표가 Product Line 을 「자산 중심」 유형으로 둔다
          { t: "Product Line", rel: "종류", why: "자산 중심 개발 방법론" },
        ] },
      ] },
      // 2026-11-29 "토픽지도에 ddd tdd sdd 같이 있어야하지 않아?" — 교재 차례도 DDD · (이벤트 스토밍) · TDD · SDD 가 붙어 있다. DDD 는 「SW 아키텍처 › MSA·DDD」에 있었다
      { name: "주도 개발(DDD·TDD·SDD)", items: [
        { t: "DDD (Domain Driven Design)", kids: [
          { t: "이벤트 스토밍(Event Storming)과 헥사고날(Hexagonal) 아키텍처", rel: "구성·기법", why: "DDD 모델링·구현 기법" },
        ] },
        "TDD (Test Driven Development)",
        "SDD(Spec-Driven Development)",
      ] },
      { name: "DevOps·SRE", items: [
        { t: "데브옵스 (DevOps)", kids: [
          { t: "SRE (Site Reliability Engineering)", rel: "확장·발전", why: "DevOps의 구글식 구현" },
        ] },
        { t: "카오스 엔지니어링 (Chaos Engineering)", kids: [
          { t: "카오스 테스트 (Chaos Test)", rel: "구성·기법", why: "혼돈 주입 실험 수행" },
        ] },
        "옵저버빌리티(Observability)",
      ] },
      { name: "릴리즈·배포", items: [
        { t: "릴리즈 엔지니어링", kids: [
          { t: "무중단 배포", rel: "구성·기법", why: "중단 없는 배포 기법" },
        ] },
      ] },
    ] },
    { name: "요구·설계", groups: [
      { name: "요구공학", items: [
        { t: "요구공학 (Requirements Engineering)", kids: [
          { t: "페르소나 (Persona)", rel: "구성·기법", why: "사용자 유형 분석 모형" },
          { t: "요구사항 추적표", rel: "구성·기법", why: "요구사항·산출물 연결 관리" },
        ] },
      ] },
      { name: "설계 원리·객체지향", items: [
        "소프트웨어 설계의 원리",
        { t: "객체지향 프로그래밍 특징", kids: [
          { t: "다형성 (Polymorphism)", rel: "구성·기법", why: "객체지향 특징의 하나" },
        ] },
        { t: "객체지향 설계 원리", kids: [
          { t: "데메테르의 법칙 (Law of Demeter)", rel: "종류", why: "결합도 낮추는 설계 원칙" },
        ] },
        { t: "디자인 패턴 (Design Pattern)", kids: [
          { t: "싱글턴 패턴 (Singleton pattern)", rel: "종류", why: "GoF 생성 패턴" },
        ] },
        "AOP (Aspect Oriented Programming)",
      ] },
      { name: "UML 모델링", items: [
        { t: "UML (정적, 동적 다이어그램)", kids: [
          { t: "클래스 다이어그램 (Class Diagram)", rel: "종류", why: "정적(구조) 다이어그램" },
          { t: "유즈케이스 다이어그램", rel: "종류", why: "동적 다이어그램" },
          { t: "상태 다이어그램 (State Diagram)", rel: "종류", why: "동적 다이어그램" },
          { t: "시퀀스 다이어그램 (Sequence Diagram)", rel: "종류", why: "동적 다이어그램" },
          { t: "Interaction overview diagram", rel: "종류", why: "활동+시퀀스 행위 다이어그램" },
        ] },
      ] },
    ] },
    { name: "SW 아키텍처", groups: [
      { name: "아키텍처 기술 표준", items: [
        "ISO/IEC/IEEE 42010:2022",
        "UML의 4+1 View Model",
      ] },
      { name: "구축·드라이버", items: [
        "SW Architecture 구축 절차",
        { t: "소프트웨어 아키텍처 드라이버 (SW Architecture Driver)", kids: [
          { t: "소프트웨어 품질 속성 시나리오", rel: "구성·기법", why: "품질 요구사항 구체화" },
        ] },
      ] },
      { name: "아키텍처 스타일", items: [
        { t: "소프트웨어 아키텍처 스타일", kids: [
          { t: "Clean Architecture", rel: "종류", why: "4계층 관심사 분리 구조" },
          { t: "MVVM (Model, View, View Model)", rel: "종류", why: "MVC 계열 표현 패턴" },
          { t: "Event Driven Architecture", rel: "종류", why: "이벤트 기반 스타일" },
        ] },
      ] },
      { name: "MSA", items: [
        { t: "MSA (Micro Service Architecture)", kids: [
          { t: "API Gateway", rel: "구성·기법", why: "MSA 진입점 구성요소" },
          { t: "SAGA패턴", rel: "구성·기법", why: "MSA 분산 트랜잭션 처리" },
          { t: "서킷 브레이커(Circuit Breaker) 패턴", rel: "구성·기법", why: "MSA 연쇄장애 차단" },
        ] },
      ] },
      { name: "아키텍처 평가", items: [
        { t: "SW Architecture 평가", kids: [
          { t: "유틸리티 트리 (Utility Tree)", rel: "구성·기법", why: "ATAM 품질 속성 트리" },
          { t: "CBAM(Cost Benefit Analysis Method)", rel: "종류", why: "비용·효용 기반 평가" },
        ] },
      ] },
    ] },
    { name: "테스트", groups: [
      { name: "테스트 기초", items: [
        "테스트 원리",
        "테스트 오라클",
        "테스트 하네스",
      ] },
      { name: "프로세스·표준", items: [
        { t: "Test Process", kids: [
          { t: "Test Exit Criteria", rel: "구성·기법", why: "테스트 종료 판단 기준" },
        ] },
        { t: "ISO 29119", kids: [
          { t: "Keyword Driven Testing", rel: "구성·기법", why: "29119 Part 5 기법" },
          { t: "ISO 29119-11", rel: "확장·발전", why: "AI 시스템 테스트 지침" },
        ] },
      ] },
      { name: "테스트 설계 기법", items: [
        "리뷰(Review)",
        "블랙박스 테스트",
        { t: "화이트박스 테스트", kids: [
          { t: "코드 커버리지(Code Coverage)", rel: "구성·기법", why: "화이트박스 커버리지 지표" },
        ] },
        { t: "경험 기반 테스트", kids: [
          { t: "탐색적 테스트", rel: "종류", why: "차터 기반 경험 테스트" },
        ] },
        "위험 기반 테스트",
        "뮤테이션 테스트 (Mutation Test)",
      ] },
      { name: "목적별 테스트", items: [
        "성능 테스트",
        "퍼징 테스트 (Fuzzing Test)",
        "리그레이션(회귀, Regression) 테스트",
        "Back to Back 테스트",
        "사용성 평가",
        "튜링 테스트",
      ] },
    ] },
    { name: "유지보수·품질", groups: [
      { name: "SW 진화·유지보수", items: [
        "Lehman의 Software 변화의 원리",
        { t: "유지보수", kids: [
          { t: "ISO/IEC/IEEE 14764", rel: "구성·기법", why: "유지보수 프로세스 표준" },
        ] },
      ] },
      { name: "재공학·리팩토링", items: [
        "3R",
        "소프트웨어 리팩토링",
      ] },
      { name: "제품 품질", items: [
        "ISO/IEC 25010:2023",
      ] },
      // McCabe — 교재 차례가 품질(25010 · 품질성능 평가 시험) 바로 뒤에 둔다. 정의도 「SW 복잡도를 계산하는 방법」이다.
      // 2026-11-29 까지 화이트박스 테스트 아래에 있었다("McCabe 회전 복잡도 토픽지도 위치 맞아?"). 교재 밖 토픽(Halstead · SW Metrics)과 같은 분류
      { name: "품질 측정", items: [
        "McCabe 회전 복잡도",
      ] },
      // 2026-11-29 "소공에 인증이 한 꼭지가 있는 거 같은데" — GS 인증은 「제품 품질·인증」, CMMI·SP 인증은 「프로세스 품질」로 갈라져 있었다. 교재 차례도 CMMI · GS · SP 가 붙어 있다
      { name: "품질 인증", items: [
        "CMMI 3.0",
        "GS 인증",
        "SP 인증",
      ] },
    ] },
    { name: "SW 안전·보안", groups: [
      { name: "안전 분석 기법", items: [
        "FTA (Fault Tree Analysis)",
        "ETA (Event Tree Analysis)",
        "FMEA (Failure Mode and Effects Analysis)",
        "HAZOP (Hazard and Operability Study)",
        "STPA (System-Theoretic Process Analysis)",
      ] },
      { name: "안전 관리 지침", items: [
        "소프트웨어 안전 확보를 위한 지침",
      ] },
      { name: "OSS·SW 보호", items: [
        { t: "오픈소스 SW 보안위협", kids: [
          { t: "오픈소스 거버넌스", rel: "문제·해결", why: "거버넌스로 위협 관리" },
          { t: "SBOM", rel: "문제·해결", why: "구성요소 명세로 추적" },
        ] },
        "난독화",
      ] },
    ] },
    { name: "SW 사업·감리", groups: [
      { name: "사업 기획·발주", items: [
        "공공기관 정보화사업 예비타당성",
        "소프트웨어사업 영향평가",
        { t: "상용 소프트웨어 직접구매 제도", kids: [
          { t: "상용소프트웨어 품질성능 평가 시험", rel: "구성·기법", why: "직접구매 대상 BMT" },
        ] },
      ] },
      { name: "규모·대가 산정", items: [
        { t: "SW 규모산정", kids: [
          { t: "Function Point", rel: "종류", why: "기능 기반 규모산정" },
        ] },
        "SW 사업대가 ('25년 개정판)",
      ] },
      { name: "감리·운영 성과", items: [
        { t: "정보시스템 감리 의무 대상과 관점별 점검 기준", kids: [
          { t: "공통감리 절차", rel: "구성·기법", why: "감리 수행 절차", kids: [
            { t: "정보시스템 감리결과보고서 (구성, 보고사항)", rel: "구성·기법", why: "감리 최종 산출물" },
          ] },
          { t: "정보시스템 운영/유지보수 감리", rel: "종류", why: "운영 단계 감리" },
          { t: "지능정보기술 감리 실무 가이드 - 클라우드 감리", rel: "종류", why: "클라우드 분야 감리" },
          { t: "지능정보기술 감리 실무 가이드 - 빅데이터 감리", rel: "종류", why: "빅데이터 분야 감리" },
        ] },
        "정보시스템 운영 성과관리",
      ] },
    ] },
  ],
  PM: [
    { name: "관리 체계·통합", groups: [
      { name: "관리 표준·원칙", items: [
        "PMBOK 8개 성과 영역 및 프로젝트 관리 12원칙(PMBOK 7판)",
      ] },
      { name: "착수·통합 계획", items: [
        "경제성 분석 기법",
        "프로젝트 관리 계획서",
      ] },
      { name: "관리 조직·감독", items: [
        "감리/PMO 비교표",
      ] },
    ] },
    { name: "범위 관리", groups: [
      { name: "범위 정의·통제", items: [
        { t: "범위관리", kids: [
          { t: "WBS (Work Breakdown Structure)", rel: "구성·기법", why: "범위 정의 산출물" },
          { t: "Scope Creep vs Gold-Plating", rel: "문제·해결", why: "범위 통제 실패 원인" },
        ] },
      ] },
      { name: "요구사항 정의", items: [
        "요구사항 수집기법",
        "요구사항 명세서 SRS",
      ] },
    ] },
    { name: "일정·원가 관리", groups: [
      { name: "활동기간 산정", items: [
        { t: "활동기간 산정기법", kids: [
          { t: "3점 산정", rel: "구성·기법", why: "낙관·비관·최빈치 산정" },
        ] },
      ] },
      { name: "일정 개발·단축", items: [
        { t: "CPM (Critical Path Method)", kids: [
          { t: "CCM (Critical Chain Management)", rel: "확장·발전", why: "자원·버퍼 반영한 CPM" },
        ] },
        "일정단축 기법",
      ] },
      { name: "성과 측정", items: [
        "EVM(Earned Value Management, 획득 가치 관리)",
      ] },
    ] },
    { name: "품질·형상 관리", groups: [
      { name: "품질 관리", items: [
        "SW 품질비용",
        "품질통제도구, QC 7",
      ] },
      { name: "형상·변경 통제", items: [
        "형상 관리",
      ] },
    ] },
    { name: "자원·팀 관리", groups: [
      { name: "자원 계획·배분", items: [
        "RACI 매트릭스",
        "자원 최적화",
      ] },
      { name: "팀 개발·리더십", items: [
        "동기부여 이론",
        "터크만 팀 개발 5단계",
        "갈등관리",
      ] },
    ] },
    { name: "위험 관리", groups: [
      { name: "위험관리 프로세스", items: [
        { t: "프로젝트 위험관리", kids: [
          { t: "정성적 위험 분석", rel: "구성·기법", why: "확률·영향 우선순위화" },
          { t: "정량적 위험 분석", rel: "구성·기법", why: "영향 수치 분석", kids: [
            { t: "몬테카를로 시뮬레이션", rel: "구성·기법", why: "무작위 샘플링 도구" },
          ] },
          { t: "위험 대응", rel: "구성·기법", why: "식별 위험 대응 계획" },
        ] },
      ] },
    ] },
    { name: "애자일 방법론", groups: [
      { name: "애자일 가치·원칙", items: [
        "Agile 선언문과 12개 원칙",
      ] },
      { name: "대표 방법론", items: [
        { t: "스크럼 (SCRUM)", kids: [
          { t: "번다운차트 (Burn Down Chart)", rel: "구성·기법", why: "스프린트 진척 도구" },
        ] },
        "XP (eXtreme Programming)",
        "린 (Lean) 방법론",
      ] },
    ] },
  ],
  AI: [
    // 2026-12-06 "지도에 넣어" — NS 「141회 대비 핵심토픽 플로우」(인공지능)의 13영역 · 단계 차례를 따른다(영역 = PDF 영역, 분류 = PDF 단계).
    // 하위 토픽은 PDF 에서도 같은 영역이면 그대로 두었다. 유전 알고리즘은 사용자가 「진화 학습」 아래에 두라고 한 것이라 PDF(③)와 달리 ① 에 둔다.
    { name: "학습 패러다임·데이터", groups: [
      { name: "데이터 준비", items: [
        "데이터라벨링과 어노테이션",
        "클래스 불균형(Class Imbalance)",
        "합성 데이터(Synthetic Data)",
        "AI Ready Data",
        "인공지능 친화적 공공데이터",
      ] },
      { name: "학습 방식", items: [
        { t: "머신러닝 학습방법", kids: [
          { t: "자기지도학습(Self-supervised Learning)", rel: "종류", why: "스스로 레이블 만드는 학습" },
          { t: "유전 알고리즘(Genetic Algorithm)", rel: "구성·기법", why: "진화학습 대표 알고리즘", at: "진화 학습" },
        ] },
        "전이학습(Transfer Learning)",
      ] },
      { name: "분산·삭제", items: [
        "연합학습(Federated Learning)",
        "머신 언러닝(Machine Unlearning)",
      ] },
    ] },
    { name: "신경망 학습 원리", groups: [
      { name: "순전파·오차", items: [
        "활성화함수(Activation Function)",
        "손실함수(Loss Function)",
      ] },
      { name: "가중치 갱신", items: [
        { t: "오류 역전파(Backpropagation)", kids: [
          { t: "기울기 소실과 기울기 폭주", rel: "문제·해결", why: "역전파 기울기 소실·발산", kids: [
            { t: "배치 정규화(Batch Normalization)", rel: "문제·해결", why: "분포 정규화로 소실 완화" },
          ] },
        ] },
        "머신러닝 옵티마이저(Optimizer)",
      ] },
      { name: "일반화", items: [
        { t: "정규화, 규제화, 표준화", kids: [
          { t: "Dropout", rel: "종류", why: "노드 비활성화 규제 기법" },
        ] },
      ] },
      { name: "경량화", items: [
        "지식 증류(Knowledge Distillation)",
      ] },
    ] },
    { name: "머신러닝 알고리즘", groups: [
      { name: "분류·군집", items: [
        "서포트 벡터 머신 SVM(Support Vector Machine)",
        "K-NN(Nearest Neighbor) Classification",
        "K-평균 알고리즘",
        "밀도기반 클러스터링(DBSCAN)",
      ] },
      { name: "유사성 척도", items: [
        "거리 공식(Distance Formula)",
        "유사도(Similarity)",
      ] },
      { name: "결합·탐색", items: [
        "앙상블 학습(Ensemble Learning)",
      ] },
      { name: "차원 축소", items: [
        { t: "차원 축소(Dimensionality Reduction)", kids: [
          { t: "PCA(Principal Component Analysis)", rel: "종류", why: "분산 최대 선형 축소" },
          { t: "LDA(Linear Discriminant Analysis)", rel: "종류", why: "클래스 분리 최대 축소" },
          { t: "SVD(Singular Value Decomposition)", rel: "종류", why: "행렬 분해 기반 축소" },
        ] },
      ] },
    ] },
    { name: "생성 모델·파운데이션 모델", groups: [
      { name: "생성 모델", items: [
        "GAN(Generative Adversarial Network)",
        "VAE(Variational Autoencoder)",
        "Diffusion 모델",
        "모델 붕괴(Model Collapse)",
      ] },
      { name: "기반 모델", items: [
        "파운데이션 모델(Foundation Model)",
        "대규모 정량 모델(LQM, Large Quantitative Models)",
      ] },
    ] },
    { name: "NLP·트랜스포머·LLM", groups: [
      { name: "언어 처리", items: [
        "자연어처리(NLP, Natural Language Processing)",
        { t: "트랜스포머(Transformer)", kids: [
          { t: "어텐션 메커니즘(Attention Mechanism)", rel: "구성·기법", why: "트랜스포머 핵심 메커니즘", kids: [
            { t: "페이지드 어텐션(Paged Attention)", rel: "확장·발전", why: "KV 캐시 페이징 관리" },
          ] },
        ] },
      ] },
      { name: "효율·모델", items: [
        "초거대 언어 모델(Large Language Model)",
      ] },
      { name: "한계·보완", items: [
        { t: "할루시네이션(Hallucination)", kids: [
          { t: "검색 증강 생성(RAG, Retrieval Augmented Generation)", rel: "문제·해결", why: "외부 검색으로 환각 완화", kids: [
            { t: "검색 삽입 생성(RIG, Retrieval Interleaved Generation)", rel: "확장·발전", why: "생성 중 반복 검색" },
            { t: "Agentic RAG(Retrieval-Augmented Generation)", rel: "확장·발전", why: "에이전트가 검색 계획" },
            { t: "온톨로지(Ontology)", rel: "구성·기법", why: "의미·관계 지식 제공" },
          ] },
        ] },
      ] },
    ] },
    { name: "LLM 튜닝·활용", groups: [
      { name: "입력 설계", items: [
        { t: "프롬프트 엔지니어링(Prompt Engineering)", kids: [
          { t: "COT(Chain of Thought)", rel: "구성·기법", why: "단계적 추론 유도 기법" },
          { t: "컨텍스트 엔지니어링(Context Engineering)", rel: "확장·발전", why: "프롬프트→맥락 설계" },
        ] },
      ] },
      { name: "파라미터", items: [
        { t: "파인 튜닝(Fine-tuning)", kids: [
          { t: "PEFT(Parameter-Efficient Fine-Tuning)", rel: "종류", why: "일부 파라미터만 튜닝", kids: [
            { t: "LoRA(Low-rank adaptation)", rel: "종류", why: "저랭크 행렬 대표 기법" },
            { t: "프롬프트 튜닝(Prompt Tuning)", rel: "종류", why: "모델 고정, 프롬프트 학습" },
          ] },
        ] },
      ] },
      { name: "구조·추론", items: [
        "MOE(Mixture of Experts)",
        { t: "테스트 타임 컴퓨팅(Test-Time Compute)", kids: [
          { t: "테스트 타임 스케일링(Test-Time Scaling, TTS)", rel: "구성·기법", why: "추론 연산량 조절 기법" },
        ] },
      ] },
      { name: "프레임워크", items: [
        { t: "랭체인(LangChain)", kids: [
          { t: "LangGraph", rel: "확장·발전", why: "LangChain 기반 멀티에이전트" },
        ] },
        "LAM(Large Action Model)",
      ] },
      { name: "확장·종합", items: [
        "대형개념모델(LCM, Large Concept Models)",
        "대규모 언어 모델(LLM) 성능 향상 기술",
      ] },
    ] },
    { name: "멀티모달·Physical AI", groups: [
      { name: "모달 확장", items: [
        { t: "멀티모달(Multimodal) AI", kids: [
          { t: "VLM(Vision Language Model)", rel: "종류", why: "비전+언어 멀티모달" },
          { t: "옴니모달(Omni-modal) AI", rel: "확장·발전", why: "전 모달리티 단일 통합" },
        ] },
        "정서 인공지능(Affective AI)",
      ] },
      { name: "피지컬", items: [
        "월드 파운데이션 모델(World Foundation Model)",
        { t: "Physical AI", kids: [
          { t: "VLA(Vision-Language-Action) 모델", rel: "구성·기법", why: "피지컬 AI 핵심 모델" },
        ] },
      ] },
      { name: "배포·특화", items: [
        { t: "엣지 AI(Edge AI)", kids: [
          { t: "온디바이스 AI", rel: "종류", why: "기기 안에서만 추론" },
        ] },
        { t: "버티컬 AI(Vertical AI)", kids: [
          { t: "도메인 특화 언어 모델(Domain-Specific Language Model)", rel: "구성·기법", why: "버티컬 AI 구현 언어 모델" },
        ] },
      ] },
    ] },
    { name: "에이전트·프로토콜", groups: [
      { name: "에이전트", items: [
        { t: "AI Agent", kids: [
          { t: "에이전틱 AI(Agentic AI)", rel: "확장·발전", why: "메모리·계획·도구로 자율" },
          { t: "BrainBody LLM", rel: "종류", why: "계층형 LLM 에이전트" },
          { t: "컴퓨터 활용형 에이전트(CUA, Computer-Using Agent)", rel: "종류", why: "화면을 보고 조작" },
        ] },
        { t: "MAS(Multi Agent System)", kids: [
          { t: "AI 오케스트레이션(AI Orchestration)", rel: "구성·기법", why: "여러 에이전트 조율" },
        ] },
        "인공지능에서 폐루프(Closed-Loop AI)",
      ] },
      { name: "연동 표준", items: [
        { t: "MCP(Model Context Protocol)", kids: [
          { t: "MCP 보안취약점 및 대응방안", rel: "문제·해결", why: "MCP 보안위협과 대응" },
        ] },
        "A2A(Agent2Agent) 프로토콜",
      ] },
      { name: "커머스", items: [
        "UCP와 ACP",
      ] },
      { name: "개발", items: [
        "바이브코딩(Vibe Coding)",
        "하네스 엔지니어링",
        "루프 엔지니어링(Loop Engineering)",
        "AI 네이티브 개발 플랫폼(AI-Native Development Platform)",
      ] },
    ] },
    { name: "AI 인프라·MLOps·평가", groups: [
      { name: "인프라", items: [
        "AI 슈퍼컴퓨팅 플랫폼(Supercomputing Platform)",
        "오픈웨이트(Open-weight) 모델",
        "오픈소스 AI",
        "AI 고속도로",
        "AI풀스택(AI Full Stack)",
        "토큰 경제",
      ] },
      { name: "운영 자동화", items: [
        "AutoML",
        { t: "MLOps", kids: [
          { t: "LLMOps", rel: "확장·발전", why: "MLOps를 LLM 운영에 확장" },
        ] },
      ] },
      { name: "평가", items: [
        "혼동행렬(Confusion Matrix)",
        "멀티모달 데이터의 품질검증 방법",
        "MLPerf",
        "LLM-as-a-Judge",
      ] },
      { name: "감시", items: [
        "모델 드리프트(Model Drift) — 컨셉 드리프트 & 데이터 드리프트",
      ] },
    ] },
    { name: "AI 위협·신뢰", groups: [
      { name: "신뢰 확보", items: [
        "편향",
        "XAI(eXplainable AI) 방법론",
        "대한민국 인공지능(AI) 윤리원칙의 3대 가치와 7대 원칙",
      ] },
      { name: "공격·위협", items: [
        { t: "인공지능 적대적 공격", kids: [
          { t: "프롬프트 인젝션(Prompt Injection)", rel: "종류", why: "LLM 대상 입력 조작 공격" },
        ] },
        "딥페이크(Deepfake)",
        "리워드 해킹(Reward Hacking)",
      ] },
      { name: "공급망", items: [
        "AI BOM(Artificial Intelligence Bill of Materials)",
      ] },
    ] },
    { name: "위험관리·AI 테스트", groups: [
      { name: "위험관리", items: [
        "AI TRiSM(AI Trust, Risk and Security Management)",
        "범용 인공지능 위험관리 프레임워크",
        "ISO/IEC 23894",
        "AI RMF(AI Risk Management Framework)",
        "Human-in-the-Loop와 Human-on-the-Loop",
      ] },
      { name: "테스트", items: [
        "튜링 테스트",
        { t: "AI 시스템 테스트", kids: [
          { t: "AI 레드팀(Red team) 테스트", rel: "종류", why: "적대적 탐색적 테스트" },
          { t: "AI 퍼플티밍(Purple Teaming)", rel: "확장·발전", why: "공격·방어 협업 검증" },
        ] },
      ] },
      { name: "테스트 표준", items: [
        "ISO/IEC 42119-2",
        "ISO 29119-11",
        "ISO/IEC 25059:2023(AI 품질모델)",
      ] },
    ] },
    { name: "AX·표준·가이드라인", groups: [
      { name: "전환 전략", items: [
        { t: "AX(AI Transformation)", kids: [
          { t: "공공 AX 전략", rel: "구성·기법", why: "공공부문 AX 추진 전략" },
        ] },
        "소버린 AI(Artificial Intelligence)",
      ] },
      { name: "표준·인증", items: [
        "인공지능 경영시스템(ISO 42001:2023)",
        "AI 신뢰성 인증",
      ] },
      { name: "도입 가이드", items: [
        { t: "공공부문 초거대AI 도입, 활용 가이드라인 2.0(2025.04)", kids: [
          { t: "범정부 AI 공통기반", rel: "구성·기법", why: "정부 공동 AI 인프라" },
        ] },
        "AI 정보시스템 감리 점검 프레임워크",
        "생성형 인공지능 서비스 이용자 보호 가이드라인",
        "생성형 AI 서비스 이용자 보호 가이드라인(2025.02.28)",
        "인공지능(AI) 도입 사업비 산정 절차",
      ] },
      { name: "데이터 품질", items: [
        { t: "인공지능 학습용 데이터 품질관리 가이드라인 v3.1", kids: [
          { t: "생성형AI 데이터 품질관리 가이드 v2.0", rel: "확장·발전", why: "생성형AI 데이터로 확장" },
        ] },
      ] },
    ] },
    { name: "AI 기본법·규제", groups: [
      { name: "법 체계", items: [
        { t: "AI 기본법", kids: [
          { t: "인공지능 투명성 확보 가이드라인", rel: "구성·기법", why: "제31조 고지·표시 지침" },
          { t: "고영향 인공지능(AI) 판단 가이드라인", rel: "구성·기법", why: "고영향 AI 판단 지침" },
          { t: "인공지능 영향평가 가이드라인", rel: "구성·기법", why: "기본권 영향평가 지침" },
        ] },
      ] },
      { name: "이행 수단", items: [
        "인공지능 생성물 워터마크 적용 기술",
      ] },
    ] },
  ],
  ST: [
    // 2026-12-06 NS 「141회 대비 핵심토픽 플로우」(확률통계)의 4영역 · 단계 차례.
    { name: "데이터 이해·요약", groups: [
      { name: "데이터 이해", items: [
        "데이터 유형",
        "표본 추출(Sampling)",
      ] },
      { name: "정제", items: [
        "이상치(Outlier)",
        "결측치(Missing Value)",
      ] },
      { name: "요약", items: [
        { t: "기술 통계(Descriptive statistics)", kids: [
          { t: "왜도(Skewness) & 첨도(Kurtosis)", rel: "구성·기법", why: "분포 형태 요약 지표" },
        ] },
      ] },
    ] },
    { name: "확률·확률분포", groups: [
      { name: "확률분포", items: [
        { t: "확률분포", kids: [
          { t: "정규분포(Normal Distribution)", rel: "종류", why: "대표 연속확률분포" },
        ] },
        "확률분포와 확률 밀도 함수",
      ] },
      { name: "대표 분포", items: [
        "중심극한정리",
      ] },
      { name: "조건부 확률", items: [
        "베이즈 정리(Bayes's theorem)",
      ] },
    ] },
    { name: "추정·가설검정", groups: [
      { name: "추론·추정·검정", items: [
        { t: "추론 통계(Inferential Statistics)", kids: [
          { t: "추정 이론(Estimation Theory)", rel: "구성·기법", why: "표본으로 모수 추정" },
          { t: "통계적 가설검정(Hypothesis Testing)", rel: "구성·기법", why: "모집단 가설 검정 방법", kids: [
            { t: "ANOVA(Analysis of variance)", rel: "종류", why: "F검정 기반 평균차 검정" },
          ] },
        ] },
      ] },
    ] },
    { name: "관계 분석·예측 모델", groups: [
      { name: "관계 분석", items: [
        "연관성 분석(association analysis) - 기초통계",
      ] },
      { name: "모델링", items: [
        { t: "회귀분석(Regression Analysis)", kids: [
          { t: "AIC(Akaike information Criterion) & BIC(Bayesian information Criterion)", rel: "구성·기법", why: "회귀 모델 선택 기준" },
        ] },
      ] },
      { name: "시간 예측", items: [
        "시계열분석",
      ] },
    ] },
  ],
  NW: [
    { name: "통신 기초", groups: [
      { name: "계층 모델", items: [
        { t: "OSI 7 Layer (ISO 7498)", kids: [
          { t: "서비스 프리미티브(Service Primitive)", rel: "구성·기법", why: "OSI 계층 간 서비스 기본형식" },
        ] },
      ] },
      { name: "부호화·변조·다중화", items: [
        { t: "전송부호화(소스 코딩, 채널 코딩, 라인 코딩)", kids: [
          { t: "PCM(Pulse-Code Modulation)", rel: "구성·기법", why: "소스 코딩 파형 부호화 방식" },
        ] },
        "QAM(Quadrature Amplitude Modulation)",
        "다중화(Multiplexing)",
      ] },
    ] },
    { name: "데이터링크 계층", groups: [
      { name: "오류 제어", items: [
        { t: "FEC(Forward Error Correction) / BEC(Backward Error Correction)", kids: [
          { t: "해밍코드(Hamming code)", rel: "구성·기법", why: "FEC 대표 정정 코드" },
          { t: "CRC(Cyclic Redundancy Check)", rel: "구성·기법", why: "BEC 오류 검출 기법" },
        ] },
      ] },
      { name: "매체 접근 제어", items: [
        "CSMA/CD",
        "CSMA/CA",
      ] },
    ] },
    { name: "IP·라우팅", groups: [
      { name: "IP 주소체계", items: [
        { t: "IPv6", kids: [
          { t: "IPv4와 IPv6 터널링", rel: "문제·해결", why: "IPv4→IPv6 전환 기술" },
        ] },
      ] },
      { name: "주소·이름 해석", items: [
        "ARP(Address Resolution Protocol)",
        "RARP(Reverse Address Resolution Protocol)",
        "DHCP(Dynamic Host Configuration Protocol)",
        "DNS(Domain Name System)",
      ] },
      { name: "라우팅 프로토콜", items: [
        { t: "라우팅 알고리즘(Routing Protocol, 거리벡터, 링크상태)", kids: [
          { t: "BGP(Border Gateway Protocol)", rel: "종류", why: "AS 간 외부 라우팅 프로토콜" },
        ] },
      ] },
    ] },
    { name: "전송·응용 서비스", groups: [
      { name: "TCP·UDP", items: [
        "TCP 와 UDP 비교",
        "TCP 연결의 설정 및 해제(Handshaking)",
        "Sliding Window & 네이글(Nagle's) 알고리즘",
        "TCP 혼잡제어",
      ] },
      { name: "차세대 전송 프로토콜", items: [
        "SCTP(Stream Control Transmission Protocol)",
        "HTTP/3",
      ] },
      { name: "트래픽 관리", items: [
        "QoS(Quality of Service)",
        "CDN(Contents Delivery Network)",
        "망 중립성(Network Neutrality)",
      ] },
    ] },
    { name: "SDN·지능형 망", groups: [
      { name: "소프트웨어 정의망", items: [
        { t: "SDN(Software Defined Network)", kids: [
          { t: "오픈플로우(OpenFlow)", rel: "구성·기법", why: "SDN 컨트롤러-장치 인터페이스" },
          { t: "SD-WAN(Software Defined-Wide Area Network)", rel: "확장·발전", why: "SDN을 WAN으로 확장 적용" },
        ] },
      ] },
      { name: "지능형 네트워크", items: [
        { t: "네트워크 지능", kids: [
          { t: "NWDAF(Network Data Analytics Function)", rel: "구성·기법", why: "AI 네트워크 분석 표준 기능" },
          { t: "인텐트 기반 네트워킹(Intent-Based Networking)", rel: "구성·기법", why: "의도 기반 자율 운용 기법" },
        ] },
        "디지털 트윈 네트워크(Digital Twin Network)",
      ] },
    ] },
    { name: "5G·6G 이동통신", groups: [
      { name: "무선 접속망(RAN)", items: [
        { t: "C-RAN(Centralized / Cloud RAN)", kids: [
          { t: "O-RAN", rel: "확장·발전", why: "C-RAN에 개방·가상화 더함" },
        ] },
        "RAN(Radio Access Network) Sharing",
      ] },
      { name: "5G 네트워크", items: [
        "네트워크 슬라이싱",
        "5G 특화망",
        "비지상네트워크(NTN, Non-Terrestrial Networks)",
      ] },
      { name: "6G·미래 전략", items: [
        { t: "6G", kids: [
          { t: "ISAC(Integrated Sensing and Communication)", rel: "구성·기법", why: "6G 통신·센싱 융합 기술" },
        ] },
        "Hyper-AI 네트워크",
      ] },
    ] },
    { name: "무선 LAN·IoT", groups: [
      { name: "무선 LAN", items: [
        { t: "Wi-Fi 7(IEEE 802.11be)", kids: [
          { t: "Wi-Fi 8(IEEE 802.11bn)", rel: "확장·발전", why: "Wi-Fi 7 다음 세대 표준" },
        ] },
        "Passive WiFi",
      ] },
      { name: "IoT·무선 기술", items: [
        "SDR(Software Defined Radio)",
        "IoT Matter",
        "무선 충전 기술",
      ] },
    ] },
  ],
  AL: [
    { name: "알고리즘 분석", groups: [
      { name: "복잡도 분석", items: [
        { t: "알고리즘 성능평가", kids: [
          { t: "빅오 표기법(O-Notation)", rel: "구성·기법", why: "상한 점근 표기법" },
        ] },
      ] },
    ] },
    { name: "정렬", groups: [
      { name: "단순 정렬", items: [
        "버블 정렬(Bubble Sort)",
        "삽입 정렬(Insertion Sort)",
      ] },
      { name: "분할 정복 정렬", items: [
        "퀵 정렬(Quick Sort)",
        "병합 정렬(Merge Sort)",
      ] },
    ] },
    { name: "해싱", groups: [
      { name: "해시 탐색", items: [
        { t: "해시 테이블", kids: [
          { t: "해싱과 충돌해결방법", rel: "구성·기법", why: "해시함수·충돌 처리" },
        ] },
      ] },
    ] },
    { name: "설계 기법", groups: [
      { name: "최적화 전략", items: [
        "동적 계획법(Dynamic Programming)",
        { t: "그리디(탐욕) 알고리즘", kids: [
          { t: "빔 탐색(Beam Search)", rel: "확장·발전", why: "K개 후보로 탐욕 보완" },
        ] },
      ] },
    ] },
    { name: "트리·그래프", groups: [
      { name: "순회", items: [
        "트리 순회(Tree Traversal)",
        "그래프 순회(Graph Traversal)",
      ] },
      { name: "최소비용·최단경로", items: [
        "최소 신장 트리(MST, Minimum Spanning Tree)",
        "다익스트라(Dijkstra) 알고리즘",
      ] },
    ] },
    { name: "압축·텍스트", groups: [
      { name: "데이터 압축", items: [
        "런랭스(Run Length) 코딩",
        "허프만(Huffman) 코딩",
      ] },
      { name: "텍스트 가중치", items: [
        "TF-IDF(Term Frequency - Inverse Document Frequency)",
      ] },
    ] },
  ],
  // 2026-11-22 "토픽지도나 정리표에 선형구조 비선형구조 나눠서 정리가 안되어있네" — 예전엔 「기초·선형 구조 / 트리 구조 / 그래프 구조」였다.
  // 교재 「선형 자료구조와 비선형 자료구조」 표의 갈래 그대로 둔다: 선형 = 연결 저장(Linked List)·제한 접근(Stack·Queue), 비선형 = 계층(Tree)·망(Graph).
  DS: [
    { name: "자료구조 분류", groups: [
      { name: "선형·비선형 구분", items: [
        "선형 자료구조와 비선형 자료구조",
      ] },
    ] },
    { name: "선형 자료구조", groups: [
      { name: "연결 저장", items: [
        "링크드 리스트(Linked List)",
      ] },
      { name: "제한 접근", items: [
        "Stack",
        "Queue",
      ] },
    ] },
    { name: "비선형 자료구조", groups: [
      { name: "계층 — 트리", items: [
        { t: "이진 탐색 트리(Binary Search Tree)", kids: [
          { t: "AVL 트리", rel: "종류", why: "높이 균형 이진탐색트리" },
          { t: "B-Tree(Balanced Tree)", rel: "확장·발전", why: "다진 균형 탐색 트리" },
        ] },
        "힙(Heap)",
      ] },
      { name: "망 — 그래프", items: [
        "방향성 비순환 그래프(DAG, Directed Acyclic Graph)",
      ] },
    ] },
  ],
  DB: [
    // 2026-12-13 "토픽지도 업데이트" — NS 「141회 대비 핵심토픽 플로우」(데이터베이스)의 17영역 · 단계 차례를 따른다(영역 = PDF 영역, 분류 = PDF 단계).
    // 하위 토픽은 PDF 에서 상위 토픽과 같은 단계에 있을 때만 그대로 두고, 단계·영역이 다르면 떼어 PDF 자리에 놓았다
    // (조인 ← SQL, 2PC ← 분산 DB, 함수적 종속성 ← 정규화, 프로파일링 ← 품질관리, 데이터 가상화 ← 패브릭, DaaP ← 메시 …).
    // PDF 에 없는 토픽(낙관적 검증 · MVCC)은 예전처럼 동시성제어 아래에 둔다.
    { name: "데이터 모델링·구조", groups: [
      { name: "구조·모델링", items: [
        "ANSI/SPARC 모델(3-단계 데이터베이스 구조) / 데이터 독립성",
        { t: "데이터베이스 모델링", kids: [
          { t: "엔티티(Entity)", rel: "구성·기법", why: "개념 모델링 구성요소" },
        ] },
      ] },
      { name: "키·무결성", items: [
        "릴레이션 키(key)",
        "데이터베이스 무결성",
        "연결함정(Connection Trap)",
      ] },
    ] },
    { name: "정규화", groups: [
      { name: "종속성·공리", items: [
        { t: "함수적 종속성(Functional Dependency)", kids: [
          { t: "암스트롱 공리(Armstrong's Axioms)", rel: "구성·기법", why: "함수종속 추론 규칙" },
        ] },
      ] },
      { name: "설계 조정", items: [
        "데이터베이스 정규화(Normalization)",
        "데이터베이스 반정규화(De-Normalization)",
      ] },
    ] },
    { name: "트랜잭션·동시성·회복", groups: [
      { name: "트랜잭션", items: [
        { t: "트랜잭션", kids: [
          { t: "Isolation Level(격리 레벨)", rel: "구성·기법", why: "고립성 보장 수준" },
        ] },
      ] },
      { name: "동시성", items: [
        { t: "DB 동시성제어", kids: [
          { t: "낙관적 검증(Validation) 기법", rel: "종류", why: "검증 기반 동시성제어" },
          { t: "MVCC(다중 버전 동시성 제어) 2가지 유형", rel: "종류", why: "버전 기반 동시성제어" },
          { t: "Wait-Die와 Wound-Wait", rel: "문제·해결", why: "Locking 교착상태 회피" },
        ] },
      ] },
      { name: "회복", items: [
        "DB 회복기법",
      ] },
    ] },
    { name: "관계대수·SQL", groups: [
      { name: "이론", items: [
        "관계대수(Relational Algebra)",
        "관계해석(Relational Calculus)",
      ] },
      { name: "구현", items: [
        "SQL(Structured Query Language)",
      ] },
    ] },
    { name: "성능 최적화", groups: [
      { name: "질의 처리", items: [
        "조인(Join)",
        "RDBMS 인덱스(index)",
      ] },
      { name: "부하 분산", items: [
        "쿼리오프로딩(Query offloading)",
        "데이터베이스 파티셔닝(Partitioning)",
        "데이터베이스 샤딩(Sharding)",
      ] },
    ] },
    { name: "분산 DB", groups: [
      { name: "분산 구조", items: [
        "분산 DB",
      ] },
      { name: "분산 트랜잭션", items: [
        "2PC",
      ] },
    ] },
    { name: "NoSQL·NewSQL", groups: [
      { name: "NoSQL", items: [
        { t: "NoSQL", kids: [
          { t: "NoSQL 데이터모델링 패턴", rel: "구성·기법", why: "NoSQL 테이블 설계 패턴" },
        ] },
      ] },
      { name: "이론", items: [
        { t: "CAP 이론과 BASE 이론", kids: [
          { t: "PACELC", rel: "확장·발전", why: "CAP 한계 보완 이론" },
        ] },
      ] },
      { name: "보완", items: [
        "NewSQL",
      ] },
    ] },
    { name: "벡터 DB", groups: [
      { name: "저장·검색", items: [
        "벡터 데이터베이스(Vector Database)",
      ] },
      { name: "근사 탐색", items: [
        "ANN(Approximate Nearest Neighbor) 알고리즘",
      ] },
    ] },
    { name: "거버넌스·표준·품질", groups: [
      { name: "기준·체계", items: [
        { t: "데이터 거버넌스(Data Governance)", kids: [
          { t: "데이터 표준화", rel: "구성·기법", why: "거버넌스 표준화 활동" },
        ] },
      ] },
      { name: "관리 활동", items: [
        "데이터 품질관리(ISO 8000)",
      ] },
    ] },
    { name: "공공데이터 제도·가이드", groups: [
      { name: "진단·인증", items: [
        "공공데이터 예방적 품질관리 진단 가이드",
        "공공데이터 품질인증 매뉴얼(2025.07.)",
        "데이터 품질인증 가이드라인 - DQ인증 (2025.02.26)",
      ] },
      { name: "표준·가치", items: [
        "공공기관 데이터베이스 표준화지침(2023년 4월 개정 고시)",
        "데이터 가치 평가",
      ] },
    ] },
    { name: "메타데이터·계보", groups: [
      { name: "메타데이터", items: [
        { t: "메타 데이터와 데이터 카탈로그", kids: [
          { t: "ISO/IEC 11179", rel: "구성·기법", why: "메타데이터 레지스트리 표준" },
          { t: "데이터 카탈로그 표준 가이드 v1.0", rel: "구성·기법", why: "국가 데이터 목록 표준" },
        ] },
      ] },
      { name: "계보", items: [
        "데이터 리니지",
      ] },
    ] },
    { name: "분석 거버넌스·성숙도", groups: [
      { name: "체계", items: [
        "데이터 분석 거버넌스(Data Analytics Governance)",
      ] },
      { name: "진단", items: [
        "데이터 분석 준비도와 데이터 분석 성숙도",
      ] },
    ] },
    { name: "데이터 준비", groups: [
      { name: "진단·정제", items: [
        { t: "데이터 전처리", kids: [
          { t: "데이터 클렌징(Cleansing)", rel: "구성·기법", why: "전처리의 데이터 정제" },
        ] },
        "데이터 프로파일링(Data Profiling)",
      ] },
      { name: "가공", items: [
        "데이터 랭글링(Data Wrangling)",
      ] },
    ] },
    { name: "분석 방법론·시각화", groups: [
      { name: "방법론", items: [
        "데이터 마이닝 방법론",
        "탐색적 데이터 분석과 확증적 데이터 분석",
        "정형/비정형 데이터 마이닝",
      ] },
      { name: "시각화", items: [
        { t: "데이터 시각화", kids: [
          { t: "빅데이터 시각화(Visualization)", rel: "종류", why: "빅데이터 대상 시각화" },
        ] },
      ] },
    ] },
    { name: "연관 규칙 마이닝", groups: [
      { name: "개념", items: [
        "연관성 분석(association analysis) - 데이터마이닝",
      ] },
      { name: "알고리즘", items: [
        { t: "Apriori 알고리즘", kids: [
          { t: "DHP(Direct Hashing & Pruning) 알고리즘", rel: "확장·발전", why: "해싱으로 후보 축소" },
        ] },
        "FP(Frequent Pattern)-Growth 알고리즘",
      ] },
    ] },
    { name: "데이터 아키텍처", groups: [
      { name: "저장·통합", items: [
        "데이터(웨어하우스, 레이크, 패브릭, 메시)",
        "데이터패브릭(Data Fabric)",
        "데이터 메시(Data Mesh)",
      ] },
      { name: "접근·스트림", items: [
        "데이터 가상화(Data Virtualization)",
        { t: "데이터 레이크하우스(Data Lakehouse)", kids: [
          { t: "델타 레이크(Delta Lake)", rel: "구성·기법", why: "트랜잭션 저장 계층" },
        ] },
        "아파치 카프카(Apache Kafka)",
      ] },
    ] },
    { name: "데이터 상품·공유", groups: [
      { name: "상품화", items: [
        "DaaP(Data as a product)",
        "데이터 파운드리(Data Foundry)",
      ] },
      { name: "공유·이동", items: [
        "한국형 데이터 스페이스(K-Data Space)",
        "데이터 상호운용성과 데이터 이동권",
      ] },
    ] },
  ],
  MG: [
    // 2026-12-13 "토픽지도 업데이트" — NS 「141회 대비 핵심토픽 플로우」(경영전략)의 12영역 · 단계 차례를 따른다(영역 = PDF 영역, 분류 = PDF 단계).
    // 하위 토픽은 PDF 에서 상위 토픽과 같은 단계에 있을 때만 그대로 두었다(SLM · BCP 지표 · DRaaS 는 다음 단계로 떼었다).
    // PDF 에 없는 토픽(리빙랩)은 시빅 해킹 뒤에 둔다.
    { name: "IT 서비스 관리", groups: [
      { name: "프레임워크", items: [
        { t: "ITSM(Information Technology Service Management)", kids: [
          { t: "ITIL(IT Infrastructure Library) 4.0", rel: "구성·기법", why: "ITSM 대표 프레임워크" },
          { t: "ITIL 5.0", rel: "확장·발전", why: "ITIL 4.0 다음 판" },
          { t: "표준운영절차(Standard Operating Procedure)", rel: "구성·기법", why: "공공 운영 13개 절차" },
        ] },
      ] },
      { name: "수준 관리", items: [
        "서비스 수준 관리 (SLM, Service Level Management)",
      ] },
    ] },
    { name: "비즈니스 연속성", groups: [
      { name: "계획·분석", items: [
        { t: "BCP (Business Continuity Planning)", kids: [
          { t: "BIA (Business Impact Analysis)", rel: "구성·기법", why: "BCP 수립 영향 분석" },
        ] },
      ] },
      { name: "지표·표준", items: [
        "BCP 지표 중 MBCO, MTPD, MAO",
        "ISO 22301",
      ] },
    ] },
    { name: "재해복구", groups: [
      { name: "복구 체계", items: [
        "DRS (Disaster Recovery System)",
      ] },
      { name: "서비스형", items: [
        "DRaaS(Disaster Recovery as a Service)",
      ] },
    ] },
    { name: "재해·안전 법제", groups: [
      { name: "법제", items: [
        "디지털 안전 3법",
      ] },
      { name: "등급 관리", items: [
        "정보시스템 등급제",
      ] },
    ] },
    { name: "IT 거버넌스", groups: [
      { name: "거버넌스", items: [
        "IT 거버넌스(IT-Governance)",
        "ISO 38500:2024",
        "IT-Compliance",
      ] },
    ] },
    { name: "환경·사업 분석", groups: [
      { name: "환경·활동", items: [
        { t: "환경분석", kids: [
          { t: "가치사슬(Value Chain)", rel: "구성·기법", why: "내부 활동 역량 분석" },
        ] },
      ] },
      { name: "사업 전략", items: [
        "BCG Matrix",
        "Ansoff Matrix",
      ] },
    ] },
    { name: "전략 실행·성과 관리", groups: [
      { name: "분석·실행", items: [
        "MECE와 LISS",
        "PDCA(Plan-Do-Check-Act, Deming Cycle)",
      ] },
      { name: "성과 관리", items: [
        "OKR",
        "BSC (Balanced Scorecard), IT-BSC (IT-Balanced Scorecard)",
        "ESG 경영",
      ] },
    ] },
    { name: "정보화 계획 수립", groups: [
      { name: "가이드·전략", items: [
        "ISP 및 ISMP 수립 공통가이드 9판(2025.05)",
        "ISP (Information Strategy Planning)",
      ] },
      { name: "사업·산정", items: [
        "ISMP (Information System Master Plan)",
        "정보시스템 하드웨어 규모산정 지침",
      ] },
    ] },
    { name: "정보화 투자", groups: [
      { name: "투자 관리", items: [
        "정보화 투자관리 가이드",
        "IT 투자성과 평가",
      ] },
      { name: "부채 관리", items: [
        "기술 부채(Technical Debt)",
      ] },
    ] },
    { name: "기술 수준·가치", groups: [
      { name: "기술 성숙", items: [
        "TRL(Technology Readiness Level)",
        "기술수용 주기(Technology Adoption Life Cycle)",
      ] },
      { name: "가치·권리", items: [
        "기술 가치 평가",
        "지식재산권",
      ] },
    ] },
    { name: "혁신 방법론", groups: [
      { name: "혁신 방법론", items: [
        "디자인 씽킹(Design Thinking)",
        "그로스 해킹(Growth hacking)",
        "시빅 해킹(Civic Hacking)",
        "리빙랩(Living Lab), S.O.S랩",
      ] },
    ] },
    { name: "경제·비즈니스 모델", groups: [
      { name: "신경제", items: [
        "서비타이제이션(Servitization)",
        "프로토콜 경제(Protocol Economy)",
        "의도 경제(Intention Economy)",
      ] },
    ] },
  ],
  SC: [
    { name: "암호 기술", groups: [
      { name: "암호 기초", items: [
        { t: "암호화(Encryption)", kids: [
          { t: "블록 암호화(Block Cipher)", rel: "종류", why: "블록 단위 분할 암호화" },
        ] },
        "Shannon의 암호 설계 원칙",
        "암호학적 보안 강도(Security Strength)",
      ] },
      { name: "해시·키 교환", items: [
        { t: "해시 함수의 안전성", kids: [
          { t: "해시 솔트(Salt)와 키 스트레칭(Key Stretching)", rel: "구성·기법", why: "해시 안전성 강화 기법" },
        ] },
        "디피-헬만 알고리즘(Diffie-Hellman Algorithm)",
      ] },
      { name: "암호 공격", items: [
        "암호 분석 공격(Cryptanalysis Attacks) 기법",
        "부채널 공격(Side Channel Attack)",
      ] },
      { name: "양자 시대 암호", items: [
        "양자 암호(Quantum Cryptography)",
        { t: "포스트 양자 암호(Post-Quantum Cryptography)", kids: [
          { t: "HNDL(Harvest Now Decrypt Later) 공격", rel: "문제·해결", why: "양자 해독 대비 선수집 위협" },
        ] },
      ] },
    ] },
    { name: "인증·접근 통제", groups: [
      { name: "전자서명 응용", items: [
        "전자봉투(Digital Envelope)",
        "이중 서명(Dual Signature)",
        "다중 서명(Multi Signature)",
        "블록체인 암호기술 가이드라인",
      ] },
      { name: "사용자 인증", items: [
        "생체 인증(텔레바이오 인증)",
        "패스키(Passkey)",
        "간편인증 인터페이스 가이드라인",
        "OAuth(Open Authorize) 2.0",
      ] },
      { name: "접근 통제", items: [
        { t: "접근 제어/접근 통제(Access Control)", kids: [
          { t: "접근 통제 모델", rel: "구성·기법", why: "접근 권한 결정 정책 모델" },
        ] },
      ] },
      { name: "제로 트러스트·망 보안", items: [
        { t: "제로트러스트 가이드라인 2.0", kids: [
          { t: "SDP(Software Defined Perimeter)", rel: "구성·기법", why: "선인증·후연결 접근제어" },
        ] },
        "국가 망 보안체계(N2SF)",
      ] },
    ] },
    { name: "공격 기법", groups: [
      { name: "네트워크 공격", items: [
        "스니핑(Sniffing) & 스푸핑(Spoofing)",
        { t: "DoS(Denial of Service)", kids: [
          { t: "DRDoS(Distributed Reflection DoS)", rel: "종류", why: "반사·증폭형 분산 DoS" },
        ] },
        "다중벡터 공격(Multi-Vector Attack)",
      ] },
      { name: "악성코드", items: [
        "루트킷(Rootkit)",
        "BPF(Berkeley Packet Filter) Door",
        "RaaS(Ransomware as a Service)",
      ] },
      { name: "유포·침투 경로", items: [
        "드라이브 바이 다운로드(Drive By Download)",
        { t: "공급망 공격(Supply Chain Attack)", kids: [
          { t: "SLSA(Supply-chain Levels for Software Artifacts)", rel: "문제·해결", why: "출처 증명으로 변조 방지" },
        ] },
      ] },
      { name: "지능형·사회공학 공격", items: [
        "사이버전(Cyber Warfare)",
        "APT(Advanced Persistent Threat) 공격",
        "AiTM(Adversary-in-the-Middle)",
        "딥보이스(Deep Voice) 피싱",
      ] },
    ] },
    { name: "애플리케이션 보안", groups: [
      { name: "웹 취약점·방어", items: [
        { t: "OWASP Top 10:2021", kids: [
          { t: "OWASP Top 10:2025", rel: "확장·발전", why: "2021판의 개정판" },
          { t: "SSRF(Server-Side Request Forgery)", rel: "구성·기법", why: "2021판 A10 취약점 항목" },
        ] },
        "WAAP(Web Application and API Protection)",
      ] },
      { name: "보안 설계·개발", items: [
        "위협 모델링(Threat Modeling)",
        "시큐어 코딩(Secure Coding)",
        "DevSecOps",
        "오픈소스 SW 보안위협",
        "Secure Software Development Framework(SSDF)",
      ] },
      { name: "SW·콘텐츠 보호", items: [
        "SW난독화",
        "DRM(Digital Right Management)",
        "디지털 워터마킹(Digital Watermarking)",
        "핑거프린팅(Fingerprinting)",
      ] },
      { name: "AI 보안", items: [
        "OWASP Top 10 for LLM Application 2025",
        "오펜시브 AI(Offensive AI)",
        "AI Agent 보안위협",
        "OWASP Agentic AI 위협 및 대응방안(Agentic AI Threats and Mitigations)",
        "AI-SPM(AI Security Posture Management)",
        "MITRE ATLAS",
      ] },
    ] },
    { name: "인프라·융합 보안", groups: [
      { name: "통신 보안 프로토콜", items: [
        "IPSec",
        { t: "TLS/SSL(Secure Socket Layer)", kids: [
          { t: "mTLS(Mutual TLS)", rel: "확장·발전", why: "클라이언트까지 상호 인증" },
        ] },
        "VPN(Virtual Private Network)",
      ] },
      { name: "DNS·메일 보안", items: [
        "DNSSEC(Domain Name System Security Extension)",
        "DNS 싱크홀(Sinkhole)",
        "DMARC(Domain-based Message Authentication, Reporting and Conformance)",
      ] },
      { name: "클라우드 보안", items: [
        "클라우드 컴퓨팅 취약점, 대응기술",
        "ISO 27017",
        "ISO 27018",
        "클라우드 보안인증 등급제(CSAP)",
        "SECaaS(Security as a Service)",
        "CWPP(Cloud Workload Protection Platform) & CSPM(Cloud Security Posture Management)",
        "SASE(Secure Access Service Edge)",
      ] },
      { name: "차량·산업제어 보안", items: [
        "자율주행 자동차 보안취약점 및 대응방안",
        "차량 사이버 보안 국제 표준(ISO 21434)",
        "스마트팩토리 보안취약점 및 대응방안",
        "IEC 62443",
      ] },
      { name: "스마트 인프라 보안", items: [
        "스마트시티 보안취약점 및 대응방안",
        "디지털 트윈(Digital Twin)의 보안 취약점 및 대응방안",
      ] },
    ] },
    { name: "관제·침해 대응", groups: [
      { name: "위협 탐지·대응", items: [
        "차세대 SIEM(Security Information and Event Management)",
        { t: "EDR(Endpoint Detection and Response)", kids: [
          { t: "XDR(eXtended Detection Response)", rel: "확장·발전", why: "EDR을 통합 탐지로 확장" },
        ] },
      ] },
      { name: "선제적 위협 대응", items: [
        { t: "공격 표면 관리(Attack Surface Management)", kids: [
          { t: "지속적인 위협 노출 관리(CTEM)", rel: "확장·발전", why: "노출 관리 전 주기로 확장" },
        ] },
        "위협 헌팅(Threat Hunting)",
        "사이버 디셉션(Cyber Deception)",
        "사이버 게놈(Cyber genome)",
      ] },
      { name: "디지털 포렌식", items: [
        { t: "디지털 포렌식(Digital Forensic)", kids: [
          { t: "클라우드 포렌식(Cloud Forensic)", rel: "종류", why: "클라우드 증거 대상 포렌식" },
          { t: "안티 포렌식(Anti-forensic)", rel: "문제·해결", why: "증거 훼손·은닉 방해" },
        ] },
        "전자증거개시제도(e-Discovery)",
      ] },
      { name: "사이버 회복력", items: [
        "디지털 면역 시스템(DIS, Digital Immune System)",
        "사이버 레질리언스(Cyber Resilience)",
      ] },
      { name: "침해사고 대응 제도", items: [
        { t: "범부처 정보보호 종합대책", kids: [
          { t: "정보통신망법 개정(침해사고 대응)", rel: "확장·발전", why: "종합대책 과제의 법제화" },
        ] },
      ] },
    ] },
    { name: "보안 관리·개인정보", groups: [
      { name: "관리체계·인증제도", items: [
        "위험분석 방법론 (ISO/IEC 13335-1, 위험분석 전략/평가)",
        { t: "정보보호 및 개인정보보호 관리체계 인증(ISMS-P)", kids: [
          { t: "정보보호 및 개인정보보호 관리체계 인증제 실효성 강화방안", rel: "확장·발전", why: "인증제도 개편안" },
        ] },
        "정보보호제품 평가·인증(CC 평가·인증) 제도",
        "정보보호 공시제도",
        "사이버 보안 성숙도 모델 인증(CMMC, Cybersecurity Maturity Model Certification)",
      ] },
      { name: "개인정보 원칙·설계", items: [
        "개인정보 프라이버시 8원칙",
        { t: "개인정보보호 중심 설계(Privacy by Design)", kids: [
          { t: "PbD(Privacy by Design) 인증제도", rel: "확장·발전", why: "PbD 적용 검증 인증제" },
        ] },
        "개인정보 영향평가(Privacy Impact Assessment)",
        "ISO 27701",
      ] },
      { name: "개인정보 처리 지침", items: [
        { t: "가명정보 처리 가이드라인", kids: [
          { t: "가명처리(Pseudonymization) 기법", rel: "구성·기법", why: "가이드라인의 가명처리 기술" },
        ] },
        "ISO/IEC 20889",
        "생체정보 보호 안내서(24.12)",
        "생성형 AI 개발·활용을 위한 개인정보 처리 안내서",
        "AI 프라이버시 리스크 관리",
      ] },
      { name: "프라이버시 강화 기술", items: [
        "개인정보 보호기술",
        { t: "PEC(Privacy-Enhancing Computation)", kids: [
          { t: "동형 암호(Homomorphic Encryption)", rel: "종류", why: "암호문 상태 연산 기술" },
          { t: "영지식증명(Zero Knowledge Proof)", rel: "종류", why: "정보 비공개 참 증명" },
          { t: "기밀컴퓨팅(Confidential Computing)", rel: "종류", why: "TEE로 사용중 데이터 보호" },
        ] },
      ] },
    ] },
  ],
  DX: [
    // 2026-11-01 디지털서비스 CONTENTS 89쪽 + CONTENTS 밖 서브노트 7개
    { name: "클라우드 인프라", groups: [
      { name: "가상화·컨테이너", items: [
        "하이퍼바이저(Hypervisor)",
        { t: "리눅스 컨테이너(Linux Container, LXC)", kids: [
          { t: "도커(Docker)", rel: "확장·발전", why: "LXC 기반 컨테이너 플랫폼" },
        ] },
        "쿠버네티스(Kubernetes)",
        "GPUaaS(GPU as a Service)",
      ] },
      { name: "클라우드 배치", items: [
        "멀티 클라우드(Multi-Cloud)",
        "분산 클라우드(Distributed Cloud)",
        "소버린 클라우드(Sovereign Cloud)",
        { t: "엣지컴퓨팅(Edge Computing)과 포그컴퓨팅(Fog Computing)", kids: [
          { t: "서비스형 엣지 머신러닝(Edge Machine Learning as-a-Service)", rel: "확장·발전", why: "엣지 ML 서비스화" },
        ] },
      ] },
      { name: "클라우드 운영·전환", items: [
        "오토 스케일링(Auto-Scaling)",
        "FinOps(Financial Operations)",
        "클라우드 마이그레이션(Cloud Migration)",
        "공공부문 SaaS 이용가이드 라인",
      ] },
    ] },
    { name: "클라우드 네이티브·플랫폼", groups: [
      { name: "클라우드 네이티브", items: [
        { t: "클라우드 네이티브(Cloud Native)", kids: [
          { t: "클라우드 네이티브(Cloud Native) 참조 아키텍처", rel: "구성·기법", why: "계층별 구성" },
          { t: "Cloud Native 12-Factor App & 15-Factor", rel: "구성·기법", why: "앱 설계 원칙" },
          { t: "클라우드 네이티브 구축운영 상세가이드('26.01)", rel: "구성·기법", why: "구축·운영 지침" },
        ] },
        "서버리스 아키텍처(Serverless Architecture)",
        "CNAPP(Cloud Native Application Protection Platform)",
      ] },
      { name: "개발·운영 플랫폼", items: [
        "깃옵스(GitOps)",
        "플랫폼 엔지니어링(Platform Engineering)",
        "로우 코드(Low Code)",
        "AI OS(Artificial Intelligence Operating System)",
      ] },
    ] },
    { name: "모빌리티", groups: [
      { name: "자율주행", items: [
        { t: "자율주행자동차의 자율주행기술 단계 및 핵심기술", kids: [
          { t: "레이더(RADAR) & 라이다(LiDAR)", rel: "구성·기법", why: "주변 인지 센서" },
          { t: "LDM(Local Dynamic Map)", rel: "구성·기법", why: "동적 지도 정보" },
        ] },
        "소프트웨어 정의 차량(Software-Defined Vehicle)",
      ] },
      { name: "기능 안전", items: [
        { t: "IEC 61508", kids: [
          { t: "ASIL(Automotive Software Integrity Levels)", rel: "확장·발전", why: "차량용 안전 등급" },
        ] },
      ] },
      { name: "교통 서비스", items: [
        "C-ITS(Cooperative-Intelligent Transport Systems)",
        "MaaS(Mobility as a service)",
        "UAM(Urban Air Mobility)",
      ] },
    ] },
    { name: "블록체인·디지털 자산", groups: [
      { name: "블록체인 기술", items: [
        { t: "블록체인 트릴레마(Trilemma)", kids: [
          { t: "라이트닝 네트워크(Lightning Network)", rel: "문제·해결", why: "오프체인 확장성" },
        ] },
        "블록체인 오라클 문제(Oracle Problem)",
      ] },
      { name: "차세대 웹", items: [
        "웹3.0(Web 3.0)",
        "오픈 에이전틱 웹(Open Agentic Web)",
      ] },
      { name: "디지털 화폐·자산", items: [
        "중앙은행 디지털화폐(CBDC: Central Bank Digital Currency)",
        "스테이블 코인(Stable coin)",
        "RWA(Real World Asset) 토큰화 프로토콜",
        "증권형 토큰(STO, Security Token Offering)",
      ] },
      { name: "지갑·결제", items: [
        { t: "디지털 지갑(Digital Wallet)", kids: [
          { t: "암호화폐 지갑(Cryptocurrency Wallet)", rel: "종류", why: "암호화폐 보관 지갑" },
        ] },
        "AP2(Agent Payments Protocol)",
      ] },
      { name: "커머스", items: [
        { t: "에이전틱 커머스(Agentic Commerce)", kids: [
          { t: "UCP(Universal Commerce Protocol)", rel: "구성·기법", why: "범용 커머스 상호 운용" },
          { t: "ACP(Agentic Commerce Protocol)", rel: "구성·기법", why: "에이전트 체크아웃 규약" },
        ] },
        "헤드리스 커머스(Headless Commerce)",
      ] },
    ] },
    { name: "제조·IoT·로봇", groups: [
      { name: "스마트 제조", items: [
        { t: "스마트 팩토리 시스템(Smart Factory System)", kids: [
          { t: "다크 팩토리(Dark Factory)", rel: "확장·발전", why: "사람 없는 자율 공장" },
        ] },
        "소프트웨어 정의 제조(SDM, Software Defined Manufacturing)",
        "AI 예지 보전(Predictive Maintenance, PdM)",
      ] },
      { name: "디지털 트윈·전환", items: [
        { t: "디지털 트윈(Digital Twin)", kids: [
          { t: "디지털 스레드(Digital Thread)", rel: "구성·기법", why: "디지털 트윈을 실현하는 기반 기술" },
        ] },
        // 트윈 트랜스포메이션 = 디지털 전환 + 지속가능성(ESG) 전환 — 디지털 트윈의 확장이 아니다(2026-12-26 지도 검수, 교재 표 「DT와 ESG의 비교」)
        "트윈 트랜스포메이션(Twin Transformation)",
        "DXaaS/DTaaS(Digital Transformation as a Service)",
      ] },
      { name: "IoT·저전력 컴퓨팅", items: [
        "지능형 IoT와 자율형 IoT",
        { t: "엠비언트 IoT(Ambient Internet of Things)", kids: [
          { t: "인터미턴트 컴퓨팅(Intermittent Computing)", rel: "구성·기법", why: "간헐 전원 연산" },
          { t: "앰비언트 인비저블 인텔리전스(Ambient Invisible Intelligence)", rel: "확장·발전", why: "보이지 않는 지능" },
        ] },
        "에너지 효율적 컴퓨팅(Energy-Efficient Computing)",
      ] },
      { name: "로봇·자동화", items: [
        { t: "AMR(Autonomous Mobile Robot)", kids: [
          { t: "SLAM(Simultaneous Localization and Mapping)", rel: "구성·기법", why: "위치추정·지도작성" },
        ] },
        "위치 측위(Positioning)",
        "클라우드 로봇 지능(Cloud Robot Intelligence)",
        "휴머노이드 로봇",
        "소프트웨어 정의 로봇(SDR, Software Defined Robot)",
        "Robot-as-a-Service(RaaS)",
        "RPA(Robotic Process Automation)",
      ] },
    ] },
    { name: "스마트 시티·공간·양자", groups: [
      { name: "스마트 시티·농업", items: [
        { t: "스마트 시티(Smart City)", kids: [
          { t: "스마트시티 데이터 거버넌스(Smart City Data Governance)", rel: "구성·기법", why: "도시 데이터 관리" },
        ] },
        "스마트 팜(Smart Farm)",
      ] },
      { name: "에너지", items: [
        "AMI(Advanced Metering Infrastructure) 2.0",
        "VPP(Virtual Power Plant)",
      ] },
      { name: "공간·몰입·웹", items: [
        "공간 컴퓨팅(Spatial Computing)",
        "디지털 휴먼(Digital Human)",
        "스마트글라스(AI 스마트안경)",
        "웹 어셈블리(Web Assembly; WASM)",
      ] },
      { name: "공간정보", items: [
        "고정밀 지도 국외 반출",
      ] },
      { name: "양자", items: [
        "양자컴퓨터(Quantum Computer)",
        { t: "양자인터넷(Quantum Internet)", kids: [
          { t: "QKDaaS(Quantum Key Distribution as a Service)", rel: "확장·발전", why: "양자키분배 서비스화" },
        ] },
      ] },
    ] },
    { name: "데이터·디지털 사회·제도", groups: [
      { name: "데이터 주권·이동", items: [
        { t: "마이 데이터(MyData)", kids: [
          { t: "개인정보 전송요구권", rel: "구성·기법", why: "정보주체 전송 권리" },
        ] },
        "데이터 상호 운용성 & 데이터 이동권",
        "데이터 스페이스(Data Space)",
        "국가 데이터 인프라(Data Infra)",
      ] },
      { name: "디지털 역량·포용", items: [
        "디지털 리터러시(Digital Literacy)",
        "디지털 성숙도(Digital Maturity)",
        "디지털 권리장전(The Digital Bill of Rights)",
        "디지털포용법",
        "유니버설디자인(universal design)과 웹접근성",
      ] },
      { name: "산업별 디지털 서비스", items: [
        "디지털 치료제(Digital Therapeutics)",
        "에듀테크(EduTech)",
        "프롭테크(Proptech)",
        "기후테크",
        "에이지테크(AgeTech)",
        "GovTech",
      ] },
      { name: "법·제도·동향", items: [
        "가상융합산업 진흥법",
        "민간투자형 SW 사업",
        "디지털서비스 전문 계약제도",
        "유럽 디지털 3법",
        "가트너(Gartner) 2026",
      ] },
    ] },
  ],
};

export type TreePlace = { i: number; area: string; group: string; depth: number };

const PLACES = new Map<string, Map<string, TreePlace>>();
/** 과목 계층을 펼친 차례 — 제목 → (차례, 영역, 분류, 깊이). 하위 토픽은 상위 바로 뒤. */
export function treePlaces(code: string): Map<string, TreePlace> {
  let m = PLACES.get(code);
  if (m) return m;
  m = new Map();
  let i = 0;
  const put = (t: string, area: string, group: string, depth: number) => {
    if (!m!.has(t)) m!.set(t, { i: i++, area, group, depth });
  };
  const walk = (k: TreeKid, area: string, group: string, depth: number) => {
    put(k.t, area, group, depth);
    for (const c of k.kids ?? []) walk(c, area, group, depth + 1);
  };
  for (const a of TOPIC_TREE[code] ?? [])
    for (const g of a.groups)
      for (const it of g.items) {
        if (typeof it === "string") put(it, a.name, g.name, 0);
        else {
          put(it.t, a.name, g.name, 0);
          for (const c of it.kids) walk(c, a.name, g.name, 1);
        }
      }
  PLACES.set(code, m);
  return m;
}

export type TreeLink = { child: string; parent: string; rel: TopicRel; why: string; at?: string };
/** 계층의 상위–하위 관계 전부(과목 순서대로) */
export const TREE_LINKS: TreeLink[] = (() => {
  const out: TreeLink[] = [];
  const walk = (parent: string, k: TreeKid) => {
    out.push({ child: k.t, parent, rel: k.rel, why: k.why, ...(k.at ? { at: k.at } : {}) });
    for (const c of k.kids ?? []) walk(k.t, c);
  };
  for (const areas of Object.values(TOPIC_TREE))
    for (const a of areas)
      for (const g of a.groups)
        for (const it of g.items) if (typeof it !== "string") for (const c of it.kids) walk(it.t, c);
  return out;
})();
