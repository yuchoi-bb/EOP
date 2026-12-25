// 최초 로그인(또는 첫 실행) 때 한 번만 저장소에 심는 초기 스크립트.
// 이후에는 저장소의 값이 원본이며, 이 파일은 다시 읽지 않는다.
const S = (en, ko) => ({ en, ko });
const Q = (en, ko) => ({ en, ko });

export const SEED_SCRIPTS = [
  {
    id: 't1', no: 1, order: 1, category: '장소묘사', title: '회사 대형 헬스장 & 수영장',
    keywords: ['회사 대형 헬스장·수영장', '수요일 5시 동호회 100m 인터벌 수영', '업무 중 졸릴 때 헬스장', '마무리'],
    questions: [
      Q('Tell me about the gym or fitness center you usually go to. Where is it located, and what does it look like? Give me as many details as possible.', '보통 가는 헬스장에 대해 말해줘. 어디에 있고 어떻게 생겼는지 최대한 자세히 설명해줘.'),
      Q('You indicated in the survey that you like swimming or working out. Describe the place where you usually exercise. What do you like most about it?', '설문에서 수영이나 운동을 좋아한다고 했는데, 주로 운동하는 장소를 묘사해줘. 그곳에서 제일 좋아하는 점은 뭐야?'),
      Q('Tell me about a facility at your workplace or neighborhood that you visit often. Why do you go there so often?', '직장이나 동네에서 자주 가는 시설에 대해 말해줘. 왜 그렇게 자주 가?'),
    ],
    sentences: [
      S('Okay, I got this. Well, my favorite place to work out is the **big gym at my company**. It is very large and clean, and it even has a **swimming pool** inside.', '좋아, 해볼게. 음, 내가 운동하기 제일 좋아하는 곳은 우리 회사의 대형 헬스장이야. 아주 넓고 깨끗하고, 안에 수영장도 있어.'),
      S('Let me tell you more about it. Every **Wednesday at 5 p.m.**, I always practice swimming there **with my club members**. We usually do **100-meter interval training**. It is pretty hard, so I get a really good workout.', '좀 더 자세히 말해줄게. 매주 수요일 오후 5시에 동호회 회원들이랑 거기서 꼭 수영 연습을 해. 보통 100m 인터벌 훈련을 해. 꽤 힘들어서 운동이 정말 잘 돼.'),
      S('Hmm, what else? Also, when I feel **sleepy or can’t focus at work**, I go to the gym for a short break. After moving my body a little, I feel fresh and ready to work again.', '음, 또 뭐가 있지? 그리고 업무 시간에 졸리거나 집중이 안 되면 잠깐 쉬러 헬스장에 가. 몸을 조금 움직이고 나면 상쾌해지고 다시 일할 준비가 돼.'),
      S('So yeah, that’s my favorite gym at my company.', '그래서 그래, 여기가 내가 제일 좋아하는 회사 헬스장이야.'),
    ],
  },
  {
    id: 't2', no: 2, order: 2, category: '인물묘사', title: '좋아하는 가수 아이유(IU)',
    keywords: ['가수 아이유 · 10년 전 TV', '유명·노래·연기·열심히 함', '노래 좋아하지만 여자 키라 듣기만 + 가족과 감상', '마무리'],
    questions: [
      Q('You indicated in the survey that you like listening to music. Who is your favorite singer or musician? Why do you like them so much?', '설문에서 음악 감상을 좋아한다고 했는데, 제일 좋아하는 가수가 누구야? 왜 그렇게 좋아해?'),
      Q('Tell me about a famous singer or celebrity in your country that you admire. How did you first learn about them, and what is your favorite song?', '우리나라에서 좋아하는 유명 가수나 연예인에 대해 말해줘. 어떻게 처음 알게 됐고, 제일 좋아하는 노래는 뭐야?'),
      Q('What kind of music do you usually listen to, and who do you listen to music with? Tell me about your favorite artist in detail.', '보통 어떤 음악을 듣고, 누구와 함께 들어? 제일 좋아하는 아티스트에 대해 자세히 말해줘.'),
    ],
    sentences: [
      S('Okay, I got this. Well, my favorite **singer** is **IU**. I first got to know her about ten years ago. I saw her on TV, and I really liked her song right away.', '좋아, 해볼게. 음, 내가 제일 좋아하는 가수는 아이유야. 한 10년 전에 처음 알게 됐어. TV에서 보고 바로 노래가 정말 좋았어.'),
      S('Let me tell you more about her. You know, she is one of the most famous singers in Korea. She is a great singer, and she is also a good **actress**. She always works very hard, so I’m a big fan of her.', '좀 더 자세히 말해줄게. 알다시피 한국에서 제일 유명한 가수 중 한 명이야. 노래도 잘하고 연기도 잘하는 배우야. 항상 정말 열심히 해서 내가 큰 팬이야.'),
      S('Hmm, what else? Actually, **I love singing too**, but IU is a female singer, so her songs are too high for me. I can’t sing them, so **I just listen to her songs**! My family and I often listen to her song, **Good Day**, in the car or at home.', '음, 또 뭐가 있지? 사실 나도 노래 부르는 걸 좋아하는데, 아이유는 여자 가수라 노래가 나한테 너무 높아. 부를 수는 없어서 듣기만 해! 우리 가족은 차에서나 집에서 \'좋은 날\'을 자주 들어.'),
      S('I hope I can go to her concert with my family someday. So yeah, that’s my favorite singer, IU.', '언젠가 가족이랑 콘서트에 가보고 싶어. 그래서 그래, 이게 내가 제일 좋아하는 가수 아이유 이야기야.'),
    ],
  },
  {
    id: 't3', no: 3, order: 3, category: '사물묘사', title: '철인3종 카본 자전거',
    keywords: ['철인3종용 구매 · 50% 세일', '검은색 · 카본 초경량 · 강렬한 디자인', '거의 매일 출근용', '마무리'],
    questions: [
      Q('You indicated in the survey that you enjoy cycling. Please describe your bicycle in detail. What does it look like, and how did you get it?', '설문에서 자전거 타기를 즐긴다고 했는데, 네 자전거를 자세히 묘사해줘. 어떻게 생겼고 어떻게 구했어?'),
      Q('Tell me about a piece of sports equipment or gear that you use often. Why did you buy it, and what do you like about it?', '자주 쓰는 운동 장비나 용품 하나에 대해 말해줘. 왜 샀고 어떤 점이 마음에 들어?'),
      Q('Do you have a favorite item that you use almost every day? Describe it for me and explain how it helps your daily life.', '거의 매일 쓰는 최애 물건이 있어? 묘사해주고 일상생활에 어떤 도움이 되는지 설명해줘.'),
    ],
    sentences: [
      S('Okay, I got this. Well, I bought my bike a few months ago **for a triathlon**. It was pretty expensive, so I was a bit worried. Luckily, there was a big sale at that time. It was 50 percent off, so I got it at a good price. How lucky, right?', '좋아, 해볼게. 음, 몇 달 전에 철인3종 대회 때문에 자전거를 샀어. 꽤 비싸서 좀 걱정했거든. 운 좋게 그때 큰 세일을 하고 있었어. 50% 할인이라 좋은 가격에 샀어. 완전 운 좋지?'),
      S('Let me tell you more about it. You know, my bike is black because black is my favorite color. It is **made of carbon**, so it is **super light** and fast. Also, the design is **very bold and cool**, so I really love it.', '좀 더 자세히 말해줄게. 알다시피 내 자전거는 검은색이야, 내가 제일 좋아하는 색이거든. 카본 소재라서 엄청 가볍고 빨라. 그리고 디자인이 아주 강렬하고 멋져서 정말 마음에 들어.'),
      S('Hmm, what else? I use my bike almost every day. I usually **ride it to work**, so it’s great for exercise too.', '음, 또 뭐가 있지? 나는 거의 매일 자전거를 타. 보통 출근할 때 타는데, 운동도 돼서 정말 좋아.'),
      S('Anyway, I’m really happy with it because it makes my life healthier and more fun. So yeah, that’s everything about my bike.', '어쨌든 정말 만족해, 내 생활을 더 건강하고 재밌게 만들어 주거든. 그래서 그래, 이게 내 자전거 이야기 전부야.'),
    ],
  },
  {
    id: 't4', no: 4, order: 4, category: '활동묘사', title: '공원 달리기 & 마라톤',
    keywords: ['공원 달리기 · 마라톤 준비', '집 10분 · 주말 가족과', '매달 참가 · 풀코스 10회', '마무리'],
    questions: [
      Q('You indicated that you enjoy jogging or running. Where do you usually go to run, and how often do you do it? Tell me everything about your running habits.', '조깅이나 달리기를 즐긴다고 했는데, 보통 어디서 얼마나 자주 달려? 달리기 습관에 대해 다 말해줘.'),
      Q('What do you normally do when you visit a park? Who do you usually go with, and why do you enjoy spending time there?', '공원에 가면 보통 뭐 해? 주로 누구랑 가고, 왜 거기서 시간 보내는 걸 좋아해?'),
      Q('What do you do to stay healthy and relieve stress? Tell me about your favorite outdoor activity in detail.', '건강을 유지하고 스트레스를 풀기 위해 뭐 해? 제일 좋아하는 야외 활동에 대해 자세히 말해줘.'),
    ],
    sentences: [
      S('Okay, I got this. Well, I really enjoy **running** at the park. Actually, I’m training for a **marathon**, so I love running outdoors. I like it because I can get some fresh air and stay healthy.', '좋아, 해볼게. 음, 나는 공원에서 달리는 걸 정말 좋아해. 사실 마라톤을 준비하고 있어서 밖에서 달리는 걸 좋아해. 신선한 공기를 마시고 건강을 지킬 수 있어서 좋아.'),
      S('The park is pretty close to my house. It takes about ten minutes on foot to get there. Sometimes I go there **with my family** on weekends. You know, it’s very popular, so it’s always busy, and the mood is bright and fun.', '그 공원은 집에서 꽤 가까워. 걸어서 10분 정도 걸려. 주말에는 가끔 가족이랑 같이 가. 알다시피 인기가 많아서 늘 사람이 많고, 분위기가 밝고 즐거워.'),
      S('Actually, I’m very busy these days, so I usually run once or twice a week. Also, **I join a marathon once a month.** **I even ran a full marathon ten times!** I’m really proud of that. If I have more time, I want to train even more.', '사실 요즘 엄청 바빠서 보통 일주일에 한두 번 달려. 그리고 매달 한 번씩 마라톤에 참가해. 풀코스도 10번이나 뛰었어! 정말 뿌듯해. 시간이 더 있으면 더 자주 연습하고 싶어.'),
      S('I think running is the best way to relax and get some energy. So yeah, that’s everything about my favorite activity.', '달리기가 쉬고 에너지를 얻는 최고의 방법이라고 생각해. 그래서 그래, 이게 내가 제일 좋아하는 활동 이야기야.'),
    ],
  },
  {
    id: 't5', no: 5, order: 5, category: '시간순서', title: '목요일 저녁 7시 아르피아 마라톤 훈련',
    keywords: ['목요일 7시 아르피아 · 동호회·코치', 'First 6분 페이스 10~15분 조깅 → Next 동적 스트레칭', 'Then C조 업힐/인터벌', 'After that 2시간 후 마무리 스트레칭'],
    questions: [
      Q('Tell me about your typical workout routine from beginning to end. What do you do first, next, and after you finish exercising?', '평소 운동 루틴을 처음부터 끝까지 말해줘. 처음에 뭐 하고, 그다음엔 뭐 하고, 운동 끝나고는 뭐 해?'),
      Q('Describe a regular schedule or club activity you participate in every week. Walk me through what happens step by step.', '매주 참여하는 정기 일정이나 동호회 활동을 설명해줘. 단계별로 어떤 일이 진행되는지 말해줘.'),
      Q('What do you usually do to prepare for a marathon or a big workout? Tell me about the steps you follow every time.', '마라톤이나 큰 운동을 준비할 때 보통 어떻게 해? 매번 따르는 순서를 말해줘.'),
    ],
    sentences: [
      S('Okay, I got this. Well, every **Thursday at 7 p.m.**, I do marathon training at **Arpia Sports Park**. I train with my **club members and our marathon coach**. Let me tell you the steps we follow.', '좋아, 해볼게. 음, 매주 목요일 저녁 7시에 아르피아 체육공원에서 마라톤 훈련을 해. 동호회 회원들과 마라톤 코치님이랑 같이 훈련해. 우리가 하는 순서를 말해줄게.'),
      S('**First**, after a quick warm-up, we jog for **10 to 15 minutes at a 6-minute pace**. **Next**, once our bodies are warm, we do **dynamic stretching** to loosen up before the main workout.', '먼저, 가볍게 준비운동을 한 뒤 6분 페이스로 10~15분 조깅을 해. 그다음엔 몸에 열이 오르면 본훈련 전에 몸을 풀기 위해 동적 스트레칭을 해.'),
      S('**Then**, we start the main training. We usually do **uphill training or interval training**. I am in **Group C**. Our group is the biggest, and everyone is **full of energy**!', '그다음 본훈련을 시작해. 보통 업힐 트레이닝이나 인터벌 트레이닝을 해. 나는 C조인데, 우리 조가 인원이 제일 많고 다들 에너지가 넘쳐!'),
      S('**After that**, when the **two-hour** training is over, we do **cool-down stretching** to relax our tight muscles and reduce pain. So yeah, that’s my Thursday marathon training routine.', '그 뒤 2시간 훈련이 끝나면 긴장된 근육을 풀고 통증을 줄이기 위해 마무리 스트레칭을 해. 그래서 그래, 이게 내 목요일 마라톤 훈련 루틴이야.'),
    ],
  },
  {
    id: 't7', no: 7, order: 6, category: '첫계기', title: '마라톤 (5년 전 시작 · 첫 10km 대회)',
    keywords: ['5년 전 마라톤 시작', '건강 위해 조깅 · 첫 10km 대회', '완주 후 뿌듯함·에너지', '현재 매달 참가 · 풀코스 10회'],
    questions: [
      Q('How did you first become interested in running or marathons? When was it, and how has your interest changed since then?', '처음에 어떻게 달리기나 마라톤에 관심을 갖게 됐어? 언제였고, 그 이후로 어떻게 바뀌었어?'),
      Q('Have you ever changed your lifestyle for your health? Tell me about how you first started working out regularly and what happened after that.', '건강을 위해 생활습관을 바꾼 적 있어? 처음 규칙적으로 운동을 시작한 계기와 그 이후 변화를 말해줘.'),
      Q('Think back to the first time you joined a race or started your favorite hobby. How did you feel at first, and why do you still love it today?', '처음 대회에 나가거나 제일 좋아하는 취미를 시작했을 때를 떠올려봐. 처음 느낌은 어땠고 왜 지금도 좋아해?'),
    ],
    sentences: [
      S('Okay, I got this. Well, let me tell you how I first got interested in **marathons**. I think it was about five years ago.', '좋아, 해볼게. 음, 내가 처음 마라톤에 관심을 갖게 된 계기를 말해줄게. 한 5년 전쯤이었던 것 같아.'),
      S('Back then, I wanted to get healthier, so I started jogging at the park near my house. One day, **I tried a 10K race for the first time.** To be honest, I was really nervous and tired at first.', '그때 건강해지고 싶어서 집 근처 공원에서 조깅을 시작했어. 어느 날 처음으로 10km 대회에 나가봤어. 솔직히 처음엔 진짜 긴장되고 힘들었어.'),
      S('But you know what? When I finished the race, it felt so great! I really loved the bright mood and energy there. It helped me relax and feel proud of myself.', '근데 그거 알아? 완주했을 때 기분이 정말 최고였어! 거기의 밝은 분위기랑 에너지가 정말 좋았어. 마음도 편해지고 나 자신이 정말 뿌듯했어.'),
      S('**Since then**, I have really loved **marathons**. Now, I join a marathon once a month, and I even ran a full marathon ten times! So yeah, that’s how I first got interested in **marathons**.', '그때부터 마라톤을 정말 좋아하게 됐어. 지금은 매달 마라톤에 참가하고, 풀코스도 10번이나 뛰었어! 그래서 그래, 이게 내가 처음 마라톤에 빠지게 된 계기야.'),
    ],
  },
  {
    id: 't8', no: 8, order: 7, category: '최근경험', title: '아르피아 업힐 훈련 (긴 고무밴드 자세 교정)',
    keywords: ['최근 목요일 아르피아 업힐 훈련', '코치님 긴 고무밴드 자세 교정', '힘들었지만 다들 즐겁게 웃음', '마무리'],
    questions: [
      Q('Tell me about the last time you went to a park or worked out with other people. What did you do, and what made that day memorable?', '가장 최근에 공원에 가거나 다른 사람들과 운동했던 때를 말해줘. 뭘 했고 왜 기억에 남아?'),
      Q('Can you describe a special or unforgettable training experience you had recently? Who were you with, and how did you feel?', '최근에 겪은 특별하거나 잊지 못할 훈련 경험을 묘사해줄래? 누구와 있었고 기분이 어땠어?'),
      Q('Tell me about a recent challenging experience related to your hobby. Even though it was hard, what happened in the end?', '최근 취미와 관련해 힘들었던 경험을 말해줘. 힘들었지만 결국 어떻게 됐어?'),
    ],
    sentences: [
      S('Okay, I got this. Well, let me tell you about my recent training at **Arpia Sports Park**. Last Thursday, I had **uphill training** there with my club members and our coach.', '좋아, 해볼게. 음, 최근 아르피아 체육공원에서 한 훈련 얘기를 해줄게. 지난 목요일에 동호회 회원들과 코치님이랑 거기서 업힐 훈련을 했어.'),
      S('Like I said before, our group is full of energy, and we always train hard. That day, our coach brought a **long rubber band** for us. We used the rubber band to **fix our running form** while running uphill. It was something new, so it was really interesting.', '아까 말했듯이 우리 조는 에너지가 넘치고 항상 열심히 훈련해. 그날 코치님이 긴 고무밴드를 가져오셨어. 업힐할 때 달리기 자세를 교정하려고 고무밴드를 썼어. 새로운 거라서 정말 흥미로웠어.'),
      S('Hmm, what else? To be honest, the training was **really hard and tiring**. My legs hurt a lot, and I was sweating so much. **Even though it was tough, everyone had a great time** and laughed together.', '음, 또 뭐가 있지? 솔직히 훈련이 정말 힘들고 피곤했어. 다리도 많이 아프고 땀도 엄청 흘렸어. 힘들었지만 다들 정말 즐거운 시간을 보내고 같이 웃었어.'),
      S('I felt so good after finishing it. So yeah, it was a really fun and memorable training day for me.', '끝나고 나니까 기분이 정말 좋았어. 그래서 그래, 나한테 정말 재밌고 기억에 남는 훈련 날이었어.'),
    ],
  },
];
