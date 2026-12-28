// 기본 스크립트를 한 번에 입에 붙일 구절로 나눈 것. '|'에서 끊는다. 고친 문장은 lib/phrases.js가 자동으로 나눈다.
export const PHRASES = `
Well, my favorite place to work out | is the big gym at my company.
It is very large and clean, | and it even has a swimming pool inside.
Every Wednesday at 5 p.m., | I always practice swimming there | with my club members.
We usually do | 100-meter interval training.
It is pretty hard, | so I get a really good workout.
Also, when I feel sleepy | or can’t focus at work, | I go to the gym | for a short break.
After moving my body a little, | I feel fresh | and ready to work again.
So yeah, | that’s my favorite gym | at my company.
I first got to know her | about ten years ago.
I saw her on TV, | and I really liked her song | right away.
You know, she is one of | the most famous singers | in Korea.
She is a great singer, | and she is also a good actress.
She always works very hard, | so I’m a big fan of her.
Actually, I love singing too, | but IU is a female singer, | so her songs are too high for me.
I can’t sing them, | so I just listen to her songs!
My family and I | often listen to her song, Good Day, | in the car or at home.
I hope I can go to her concert | with my family someday.
Well, I bought my bike | a few months ago | for a triathlon.
It was pretty expensive, | so I was a bit worried.
Luckily, there was a big sale | at that time.
It was 50 percent off, | so I got it at a good price.
You know, my bike is black | because black is my favorite color.
It is made of carbon, | so it is super light and fast.
Also, the design is | very bold and cool, | so I really love it.
I use my bike | almost every day.
I usually ride it to work, | so it’s great for exercise too.
Anyway, I’m really happy with it | because it makes my life | healthier and more fun.
Well, I really enjoy running | at the park.
Actually, I’m training for a marathon, | so I love running outdoors.
I like it because | I can get some fresh air | and stay healthy.
The park is pretty close | to my house.
It takes about ten minutes | on foot to get there.
Sometimes I go there | with my family on weekends.
You know, it’s very popular, | so it’s always busy, | and the mood is bright and fun.
Actually, I’m very busy these days, | so I usually run | once or twice a week.
Also, I join a marathon | once a month.
I even ran a full marathon | ten times!
If I have more time, | I want to train even more.
I think running is the best way | to relax and get some energy.
So yeah, that’s everything | about my favorite activity.
Well, every Thursday at 7 p.m., | I do marathon training | at Arpia Sports Park.
I train with my club members | and our marathon coach.
Let me tell you | the steps we follow.
First, after a quick warm-up, | we jog for 10 to 15 minutes | at a 6-minute pace.
Next, once our bodies are warm, | we do dynamic stretching | to loosen up | before the main workout.
Then, we start | the main training.
We usually do uphill training | or interval training.
Our group is the biggest, | and everyone is full of energy!
After that, when the two-hour training is over, | we do cool-down stretching | to relax our tight muscles | and reduce pain.
So yeah, that’s my Thursday | marathon training routine.
Well, let me tell you | how I first got interested | in marathons.
I think it was | about five years ago.
Back then, I wanted to get healthier, | so I started jogging | at the park near my house.
One day, I tried a 10K race | for the first time.
To be honest, I was really nervous | and tired at first.
When I finished the race, | it felt so great!
I really loved the bright mood | and energy there.
It helped me relax | and feel proud of myself.
Since then, | I have really loved marathons.
Now, I join a marathon once a month, | and I even ran a full marathon | ten times!
So yeah, that’s how I first | got interested in marathons.
Well, let me tell you about | my recent training | at Arpia Sports Park.
Last Thursday, I had uphill training there | with my club members | and our coach.
Like I said before, | our group is full of energy, | and we always train hard.
That day, our coach brought | a long rubber band for us.
We used the rubber band | to fix our running form | while running uphill.
It was something new, | so it was really interesting.
To be honest, the training was | really hard and tiring.
My legs hurt a lot, | and I was sweating so much.
Even though it was tough, | everyone had a great time | and laughed together.
I felt so good | after finishing it.
So yeah, it was a really fun | and memorable training day | for me.
Let me tell you more | about it.
Let me tell you more | about her.
`.trim().split('\n').map((l) => l.split(' | '));
