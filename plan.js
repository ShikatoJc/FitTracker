/**
 * FitTracker Pro V2 - 专业动作库与智能替换算法 (plan.js)
 */

const EXERCISE_LIBRARY = {
  chest: [
    {
      name: '杠铃卧推',
      muscleGroup: 'chest',
      secondaryMuscles: ['三角肌前束', '肱三头肌'],
      difficulty: 'intermediate',
      equipment: 'barbell',
      sets: 4,
      reps: '8-10',
      restTime: 120,
      instructions: [
        '双脚踩实地面，肩胛骨后缩下沉锁死在凳面上，保持胸椎适度挺起',
        '握距约为肩宽的 1.5 倍，杠铃垂直下落至胸肌中下部（乳头连线附近）',
        '胸肌发力推起杠铃至顶峰，手腕保持中立不后翻，肘关节微屈不锁死'
      ],
      commonMistakes: [
        '❌ 耸肩借力：肩胛骨失去锁定，导致前束压力过大',
        '❌ 杠铃弹胸：触胸时利用胸骨弹性借力，易损伤软骨',
        '❌ 肘关节过度外展：大臂与躯干夹角大于 75 度极易导致肩袖撞击'
      ]
    },
    {
      name: '哑铃上斜卧推',
      muscleGroup: 'chest',
      secondaryMuscles: ['三角肌前束', '肱三头肌'],
      difficulty: 'intermediate',
      equipment: 'dumbbell',
      sets: 4,
      reps: '10-12',
      restTime: 90,
      instructions: [
        '调节卧推凳角度为 30°~45°，避免角度过高导致前束代偿',
        '哑铃下放至胸肌上侧产生充分拉伸感，前臂始终垂直于地面',
        '推起时沿轻微弧线向上推起靠拢，顶峰主动挤压上胸'
      ],
      commonMistakes: [
        '❌ 凳面角度太陡（>60°），变成推肩动作',
        '❌ 下放下限不够，未让上胸肌纤维获得充分拉伸'
      ]
    },
    {
      name: '双杠臂屈伸',
      muscleGroup: 'chest',
      secondaryMuscles: ['肱三头肌', '三角肌前束'],
      difficulty: 'advanced',
      equipment: 'bodyweight',
      sets: 3,
      reps: '8-12',
      restTime: 90,
      instructions: [
        '双手撑杠，身体前倾约 30°（下巴微收），双腿后屈交叉以强化下胸刺激',
        '慢速下落至大臂与地面平行，手肘向后微收不外撇',
        '胸肌下部与三头协同发力推起至身体伸直'
      ],
      commonMistakes: [
        '❌ 身体过度直立：刺激会完全转移到肱三头肌',
        '❌ 下落过深导致肩膀前引，造成肩锁关节扭伤'
      ]
    },
    {
      name: '绳索夹胸',
      muscleGroup: 'chest',
      secondaryMuscles: ['三角肌前束'],
      difficulty: 'beginner',
      equipment: 'cable',
      sets: 3,
      reps: '12-15',
      restTime: 60,
      instructions: [
        '将滑轮调至肩部高度或上方，弓步站立保持躯干稳定',
        '肘部微屈并固定角度，想象环抱大树在胸前顶峰挤压收缩 1 秒',
        '慢速离心控制张力放回，直至胸大肌被充分拉开'
      ],
      commonMistakes: [
        '❌ 动作过程中屈伸肘部，将夹胸做成推胸',
        '❌ 身体大幅前后晃动借力'
      ]
    },
    {
      name: '俯卧撑',
      muscleGroup: 'chest',
      secondaryMuscles: ['核心肌群', '肱三头肌'],
      difficulty: 'beginner',
      equipment: 'bodyweight',
      sets: 3,
      reps: '15-20',
      restTime: 60,
      instructions: [
        '双手略宽于肩，头、背、臀、脚跟保持在一条直线上',
        '核心与臀部夹紧，慢速下落至胸口离地 2-3 cm，推起至还原'
      ],
      commonMistakes: [
        '❌ 塌腰撅臀，核心未建立支撑张力',
        '❌ 头部下垂先触地，动作行程缩水'
      ]
    }
  ],
  back: [
    {
      name: '引体向上',
      muscleGroup: 'back',
      secondaryMuscles: ['肱二头肌', '三角肌后束', '前臂'],
      difficulty: 'intermediate',
      equipment: 'bodyweight',
      sets: 4,
      reps: '8-12',
      restTime: 120,
      instructions: [
        '双手全握单杠，握距约为肩宽 1.5 倍，下沉肩胛骨启动背阔肌',
        '胸部向上迎向单杠，将下巴或锁骨拉过单杠高度',
        '匀速离心下落至手臂接近伸直，全程核心紧绷不晃动'
      ],
      commonMistakes: [
        '❌ 借力甩腿摆荡上拉，背部刺激减半',
        '❌ 耸肩缩颈，手臂过度代偿'
      ]
    },
    {
      name: '杠铃划船',
      muscleGroup: 'back',
      secondaryMuscles: ['三角肌后束', '竖脊肌', '肱二头肌'],
      difficulty: 'intermediate',
      equipment: 'barbell',
      sets: 4,
      reps: '8-10',
      restTime: 90,
      instructions: [
        '屈髋俯身约 45°，背部保持平直紧绷，核心收紧建立腹压',
        '沿大腿前侧将杠铃划向肚脐方向，肘关节向后上方牵引',
        '顶峰挤压背阔肌与斜方肌中下部，匀速控制下放'
      ],
      commonMistakes: [
        '❌ 龟背弓腰拉起，极易造成下背竖脊肌劳损',
        '❌ 躯干随杠铃上下剧烈起伏晃动'
      ]
    },
    {
      name: '高位下拉',
      muscleGroup: 'back',
      secondaryMuscles: ['肱二头肌', '大圆肌'],
      difficulty: 'beginner',
      equipment: 'cable',
      sets: 4,
      reps: '10-12',
      restTime: 75,
      instructions: [
        '大腿固定在挡板下方，微挺胸微后仰（约 10°~15°）',
        '下拉时手肘垂直指向地面，将横杆拉至上胸锁骨下方',
        '顶峰收缩 1 秒，缓慢放回感受背阔肌纵向拉伸'
      ],
      commonMistakes: [
        '❌ 大幅后仰利用身体自重甩下把手',
        '❌ 用手腕拼命内扣代偿'
      ]
    },
    {
      name: '单臂哑铃划船',
      muscleGroup: 'back',
      secondaryMuscles: ['三角肌后束', '菱形肌'],
      difficulty: 'beginner',
      equipment: 'dumbbell',
      sets: 3,
      reps: '10-12',
      restTime: 60,
      instructions: [
        '同侧单膝与手掌支撑于卧推凳，背部与地面保持平行',
        '持哑铃一侧下沉肩胛，将哑铃沿弧线拉向髋关节侧上方',
        '全程躯干保持中立平稳，不随动作大幅扭转'
      ],
      commonMistakes: [
        '❌ 身体向发力侧过度旋转借力',
        '❌ 哑铃直上直下变成二头弯举'
      ]
    },
    {
      name: '传统硬拉',
      muscleGroup: 'back',
      secondaryMuscles: ['臀大肌', '腘绳肌', '核心'],
      difficulty: 'advanced',
      equipment: 'barbell',
      sets: 4,
      reps: '6-8',
      restTime: 150,
      instructions: [
        '双脚与髋同宽站立，杠铃紧贴小腿前侧',
        '屈髋屈膝，背部绷紧锁死，深吸气建立腹内压',
        '脚跟蹬地发力，杠铃贴身拉起，顶点锁定髋关节（不后仰）'
      ],
      commonMistakes: [
        '❌ 弯腰龟背启动硬拉',
        '❌ 顶端过度超伸腰椎后仰'
      ]
    }
  ],
  legs: [
    {
      name: '杠铃深蹲',
      muscleGroup: 'legs',
      secondaryMuscles: ['臀大肌', '核心', '内收肌群'],
      difficulty: 'intermediate',
      equipment: 'barbell',
      sets: 4,
      reps: '8-10',
      restTime: 120,
      instructions: [
        '杠铃稳固放置于斜方肌上，双脚略宽于肩，脚尖外展 20°~30°',
        '屈髋与屈膝同步启动，平稳下蹲至髋关节略低于膝盖水平面',
        '脚掌全脚掌（重心在足弓偏后）蹬地，膝关节与脚尖方向一致站起'
      ],
      commonMistakes: [
        '❌ 膝盖内扣（Knee Cave），造成内侧副韧带高压',
        '❌ 脚后跟离地，重心过度前移压向膝盖',
        '❌ 底部骨盆过度眨眼翻转（Butt Wink）'
      ]
    },
    {
      name: '罗马尼亚硬拉',
      muscleGroup: 'legs',
      secondaryMuscles: ['腘绳肌', '臀大肌', '竖脊肌'],
      difficulty: 'intermediate',
      equipment: 'barbell',
      sets: 4,
      reps: '10-12',
      restTime: 90,
      instructions: [
        '双脚与髋同宽，微屈膝后固定膝关节角度不再弯曲',
        '核心收紧，主要通过向后推髋将杠铃沿大腿下放至小腿中部',
        '大腿后侧腘绳肌感受强烈拉伸后，臀大肌主动收紧向前推髋还原'
      ],
      commonMistakes: [
        '❌ 膝盖过度弯曲做成普通硬拉',
        '❌ 杠铃脱离腿部前侧导致下背受力代偿'
      ]
    },
    {
      name: '倒蹬机腿举',
      muscleGroup: 'legs',
      secondaryMuscles: ['股四头肌', '臀大肌'],
      difficulty: 'beginner',
      equipment: 'machine',
      sets: 4,
      reps: '12-15',
      restTime: 90,
      instructions: [
        '臀背紧贴座椅靠背，双脚置于踏板中间稍偏上，间距与肩同宽',
        '控制重量下落至膝关节呈 90° 直角',
        '蹬起时膝盖顺着脚尖方向，顶端保留微屈不完全锁死'
      ],
      commonMistakes: [
        '❌ 蹬至最高点瞬间膝关节猛烈锁死撞击',
        '❌ 下落过深导致下背部与尾骨离开靠背卷起'
      ]
    },
    {
      name: '哑铃箭步蹲',
      muscleGroup: 'legs',
      secondaryMuscles: ['臀大肌', '核心平衡'],
      difficulty: 'beginner',
      equipment: 'dumbbell',
      sets: 3,
      reps: '10-12',
      restTime: 60,
      instructions: [
        '双手持哑铃，迈出一大步，躯干直立或略微前倾',
        '下蹲至前后双腿膝关节均呈 90°，后膝接近地面但不磕地',
        '前脚脚跟发力蹬地还原'
      ],
      commonMistakes: [
        '❌ 步幅太小导致前膝严重前冲且脚跟抬起',
        '❌ 躯干左右剧烈晃动失去核心稳定'
      ]
    }
  ],
  shoulders: [
    {
      name: '站姿杠铃推举',
      muscleGroup: 'shoulders',
      secondaryMuscles: ['三角肌前束', '肱三头肌', '核心'],
      difficulty: 'intermediate',
      equipment: 'barbell',
      sets: 4,
      reps: '8-10',
      restTime: 120,
      instructions: [
        '双脚与肩同宽站稳，核心与臀部收紧锁死，杠铃架于锁骨上方',
        '小臂垂直于地面，向上发力推起杠铃',
        '当杠铃推过头顶时，头部微微向前伸，杠铃与脚跟重心在同一直线'
      ],
      commonMistakes: [
        '❌ 骨盆过度前倾，腰椎超伸后仰借力',
        '❌ 肘部向两侧过分打开'
      ]
    },
    {
      name: '哑铃侧平举',
      muscleGroup: 'shoulders',
      secondaryMuscles: ['三角肌中束'],
      difficulty: 'beginner',
      equipment: 'dumbbell',
      sets: 4,
      reps: '12-15',
      restTime: 60,
      instructions: [
        '手持哑铃微前倾，肘部保持微屈并固定角度',
        '中束发力带动大臂向身体两侧上方提起至与地面平行',
        '慢速控制下放，保持中束恒定张力'
      ],
      commonMistakes: [
        '❌ 耸肩借力，斜方肌过度代偿',
        '❌ 依靠躯干大幅前后摆动甩起哑铃'
      ]
    },
    {
      name: '绳索面拉',
      muscleGroup: 'shoulders',
      secondaryMuscles: ['三角肌后束', '菱形肌', '肩袖外旋肌群'],
      difficulty: 'beginner',
      equipment: 'cable',
      sets: 3,
      reps: '15-20',
      restTime: 60,
      instructions: [
        '滑轮调至面部高度，双手大拇指朝后握住绳索双头',
        '拉向面部鼻梁高度，同时手腕向两侧分开、大臂外旋',
        '顶峰挤压肩胛骨与后束 1 秒后慢速还原'
      ],
      commonMistakes: [
        '❌ 只是向下直拉，未完成肩关节外旋动作',
        '❌ 身体过度后仰代偿'
      ]
    }
  ],
  arms: [
    {
      name: '杠铃弯举',
      muscleGroup: 'arms',
      secondaryMuscles: ['肱二头肌', '前臂肌群'],
      difficulty: 'beginner',
      equipment: 'barbell',
      sets: 4,
      reps: '10-12',
      restTime: 60,
      instructions: [
        '掌心向上握住杠铃，大臂紧贴身体两侧肋骨',
        '肘关节为唯一轴心发力向上弯举至二头肌完全收缩',
        '慢速离心下放至手臂接近伸直'
      ],
      commonMistakes: [
        '❌ 大臂前后大幅摆动，利用惯性甩起杠铃',
        '❌ 腕关节过度屈曲代偿'
      ]
    },
    {
      name: '绳索三头下压',
      muscleGroup: 'arms',
      secondaryMuscles: ['肱三头肌'],
      difficulty: 'beginner',
      equipment: 'cable',
      sets: 4,
      reps: '12-15',
      restTime: 60,
      instructions: [
        '屈髋微俯身，大臂垂直于地面并夹紧身体两侧',
        '三头肌发力下压绳索至手臂完全伸直，底部可略向外分开',
        '控制放回至手肘呈 90°'
      ],
      commonMistakes: [
        '❌ 肘部前后窜动无法固定轴心',
        '❌ 耸肩用体重向下猛压'
      ]
    }
  ],
  abs: [
    {
      name: '悬垂举腿',
      muscleGroup: 'abs',
      secondaryMuscles: ['腹直肌下部', '髂腰肌'],
      difficulty: 'intermediate',
      equipment: 'bodyweight',
      sets: 3,
      reps: '12-15',
      restTime: 60,
      instructions: [
        '双手悬挂于单杠上，保持肩胛骨沉稳',
        '腹肌发力带动骨盆向胸口方向卷起，而不是仅仅抬大腿',
        '控制慢速下放，不利用摆荡'
      ],
      commonMistakes: [
        '❌ 身体前后大幅荡秋千借力',
        '❌ 仅活动髋关节，骨盆未卷起'
      ]
    },
    {
      name: '平板支撑',
      muscleGroup: 'abs',
      secondaryMuscles: ['腹横肌', '核心深层稳定肌'],
      difficulty: 'beginner',
      equipment: 'bodyweight',
      sets: 3,
      reps: '45-60秒',
      restTime: 60,
      instructions: [
        '手肘与肩同宽撑地，脚尖踩地',
        '骨盆微后倾，腹肌与臀肌强力收缩夹紧，身体成板状'
      ],
      commonMistakes: [
        '❌ 塌腰下沉造成腰椎压迫',
        '❌ 撅臀逃避核心受力'
      ]
    }
  ],
  glutes: [
    {
      name: '杠铃臀推',
      muscleGroup: 'glutes',
      secondaryMuscles: ['腘绳肌', '内收肌'],
      difficulty: 'intermediate',
      equipment: 'barbell',
      sets: 4,
      reps: '10-12',
      restTime: 90,
      instructions: [
        '上背靠于训练凳边缘，杠铃置于髋部，双脚踩实地面',
        '脚跟发力推起髋部，直至躯干与大腿呈水平直线',
        '顶点下巴微收，眼睛目视前方，强力夹紧臀大肌 1 秒'
      ],
      commonMistakes: [
        '❌ 头部向上仰望导致腰椎过度反弓',
        '❌ 动作幅度不完全未达到水平锁定'
      ]
    }
  ]
};

const SPLIT_TEMPLATES = {
  fullBody: {
    splitName: '全身高效激活 (Full Body)',
    splitDescription: '每次唤醒全身大肌群，适合每周 2-3 天训练者',
    buildDays: (freq) => {
      const days = [];
      for (let i = 0; i < freq; i++) {
        days.push({
          day: i + 1,
          name: `全身综合训练 Day ${i + 1}`,
          exercises: [
            EXERCISE_LIBRARY.legs[0],
            EXERCISE_LIBRARY.chest[0],
            EXERCISE_LIBRARY.back[1],
            EXERCISE_LIBRARY.shoulders[1],
            EXERCISE_LIBRARY.abs[1]
          ]
        });
      }
      return days;
    }
  },
  upperLower: {
    splitName: '上下肢分化 (Upper / Lower)',
    splitDescription: '上下肢循环交替，给予肌群充分恢复空间',
    buildDays: (freq) => {
      const days = [];
      for (let i = 0; i < freq; i++) {
        const isUpper = i % 2 === 0;
        days.push({
          day: i + 1,
          name: isUpper ? '上半身力量日' : '下半身与核心日',
          exercises: isUpper
            ? [EXERCISE_LIBRARY.chest[0], EXERCISE_LIBRARY.back[0], EXERCISE_LIBRARY.shoulders[0], EXERCISE_LIBRARY.chest[1], EXERCISE_LIBRARY.arms[0]]
            : [EXERCISE_LIBRARY.legs[0], EXERCISE_LIBRARY.legs[1], EXERCISE_LIBRARY.glutes[0], EXERCISE_LIBRARY.legs[2], EXERCISE_LIBRARY.abs[0]]
        });
      }
      return days;
    }
  },
  ppl: {
    splitName: '推拉腿三分化 (PPL Split)',
    splitDescription: '经典推/拉/腿循环，进阶力量与塑形黄金方案',
    buildDays: (freq) => {
      const patterns = [
        { name: '推力日 (胸/肩/三头)', exercises: [EXERCISE_LIBRARY.chest[0], EXERCISE_LIBRARY.chest[1], EXERCISE_LIBRARY.shoulders[0], EXERCISE_LIBRARY.shoulders[1], EXERCISE_LIBRARY.arms[1]] },
        { name: '拉力日 (背/二头)', exercises: [EXERCISE_LIBRARY.back[0], EXERCISE_LIBRARY.back[1], EXERCISE_LIBRARY.back[3], EXERCISE_LIBRARY.arms[0], EXERCISE_LIBRARY.shoulders[2]] },
        { name: '腿部与核心日', exercises: [EXERCISE_LIBRARY.legs[0], EXERCISE_LIBRARY.legs[1], EXERCISE_LIBRARY.glutes[0], EXERCISE_LIBRARY.legs[3], EXERCISE_LIBRARY.abs[0]] }
      ];
      const days = [];
      for (let i = 0; i < freq; i++) {
        const p = patterns[i % 3];
        days.push({ day: i + 1, name: p.name, exercises: p.exercises });
      }
      return days;
    }
  }
};

/**
 * P1-6 场景化智能动作替换算法
 */
function getSmartAlternatives(currentName, muscleGroup, reason = 'variety') {
  const pool = (EXERCISE_LIBRARY[muscleGroup] || []).filter(e => e.name !== currentName);
  if (!pool.length) return [];

  return pool.map(ex => {
    let matchScore = 86;

    if (reason === 'no_equipment' || reason === 'home') {
      if (ex.equipment === 'dumbbell' || ex.equipment === 'bodyweight') matchScore += 12;
      if (ex.equipment === 'barbell') matchScore -= 28;
    } else if (reason === 'too_difficult') {
      if (ex.difficulty === 'beginner') matchScore += 10;
      if (ex.difficulty === 'advanced') matchScore -= 25;
    } else if (reason === 'discomfort') {
      if (ex.equipment === 'cable' || ex.equipment === 'dumbbell') matchScore += 9;
      if (ex.equipment === 'barbell') matchScore -= 12;
    } else {
      matchScore += Math.floor(Math.random() * 8);
    }

    return {
      ...ex,
      matchScore: Math.min(99, Math.max(60, matchScore))
    };
  }).sort((a, b) => b.matchScore - a.matchScore);
}

function generatePlan(profile) {
  if (!profile) return null;
  const freq = parseInt(profile.frequency) || 4;
  let template = freq <= 3 ? SPLIT_TEMPLATES.fullBody : freq === 4 ? SPLIT_TEMPLATES.upperLower : SPLIT_TEMPLATES.ppl;
  const days = template.buildDays(freq);

  const plan = {
    splitName: template.splitName,
    splitDescription: template.splitDescription,
    totalDays: days.length,
    days,
    generatedAt: Date.now()
  };

  DB.savePlan(plan);
  return plan;
}