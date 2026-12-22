const question = '(?:本题|这道题|这题|原题|整道题|整题|全题|第\\s*[一二三四五六七八九十\\d]+\\s*问|问题\\s*[一二三四五六七八九十\\d]+)'
const choice = '(?:模型|方法|算法|指标|权重|变量|假设|方案|策略)'

const asksHowToSolve = new RegExp(
  question + '.{0,18}(?:(?:怎么|如何)(?:做|解|建模|选|写|下手)|(?:用|选)(?:什么|哪[个种类])|(?:能|可)用哪些' + choice + ')' +
  '|^(?:这要|我该)?(?:怎么做|怎么解|如何解题|如何建模|解题方向|解题思路|解法|求解|答案)[呢吗]*$',
)
const asksToSolve = new RegExp(
  '(?:帮我|替我|代我|给我|请|直接|完整)(?:直接|完整)?(?:做完|完成|解决|解答|求解|做|解)' + question +
  '|(?:帮我|替我|代我|请|直接|完整)(?:直接|完整)?(?:求解|解答|解题|建模)(?:吧|[好吗呢]|$)' +
  '|(?:写|生成|完成|做完|解答|求解).{0,10}(?:整题|整道题|全题|全部小问)' +
  '|(?:写|生成|完成).{0,8}' + question + '.{0,8}(?:完整|全部)(?:的)?(?:代码|程序|推导|解答|答案)',
)
const asksForChoice = new RegExp(
  '(?:替我|代我|帮我|给我|你来|由你|自动|自行)(?:直接)?(?:挑选|选择|决定|确定|挑|选)(?:用|一个|最佳|最合适的)?(?:' + choice + '|用什么|哪个|哪种)' +
  '|(?:替我|代我|帮我)(?:决定|选择?|挑)(?:用)?[^，,]{1,14}还是[^，,]{1,14}' +
  '|(?:用|采用|选择?|挑)(?:什么|哪[个种类]|哪一种)(?:建模|解题|统计)?' + choice +
  '|(?:用|选)什么来(?:做|解)' + question +
  '|(?:哪个|哪种|哪一个)(?:模型|方法|算法|指标|方案)?(?:比较|更|最)?(?:合适|适合|好)(?:用来(?:做|解)' + question + ')?(?:呢|吗|$)' +
  '|' + choice + '怎么选$',
)
const asksForDirections = new RegExp(
  '(?:给我|给出(?!的)|提供(?!的)|列出(?!的)|推荐(?!的)|展示|提出(?!的)|设计(?!的)|制定(?!的)|想要|想看|需要|有没有|有什么|有哪些|告诉我|帮我想|来[个点]|找[个些])' +
  '(?:(?:几个|一个|两种|几种|一条|一些|具体的?|合适的?|完整的?|候选的?|可行的?|可用的?)|' + question + '|的){0,5}' +
  '(?:解题(?:方向|思路|方法|步骤|路线)?|建模(?:方向|思路|方法|方案|策略)|解法|方向|思路|方案|最终(?:答案|结论)|答案|解答)' +
  '|(?:给我|给出|提供|列出|推荐|帮我想|告诉我|有没有|有哪些|想看|想听|来点|来几个|来两个).{0,40}(?:方向|思路|解法|路线|解题步骤|建模方案)' +
  '|(?:给我|来|提供|推荐)(?:一|两|几|[三四五六七八九十]|[0-9]+)(?:个|套|种|条).{0,20}(?:方案|算法|模型|方法)' +
  '|(?:推荐|提供|列出)(?:几个|几种|一些|可选的?|合适的?|候选的?|可用的?){1,3}(?:建模)?(?:模型|算法|指标|方法)' +
  '|(?:解题|建模)(?:有|可以有)?(?:哪些|什么)(?:方法|模型|方向|思路|方案)' +
  '|(?:直接|替我|代我)(?:告诉我|给出|给我|写出|得出|下)(?:最终的?|' + question + '的?)?(?:结论|答案)',
)

const implementsSpecifiedMethod =
  /(?:按(?:照)?(?:我(?:的|选的|指定的|给出的)|已(?:选|定)|上面的|这个|这套)|(?:按(?:照)?|使用|用|采用)[^,，。]{0,16}(?:回归|规划|聚类|最小二乘|标准差|极差|遗传算法|模拟退火|TOPSIS)).{0,36}(?:写|生成|实现).{0,22}(?:代码|程序|Python)/i

// A quotation in a command may identify a column. For intent, treat its content as reference only.
export function unquotedCommand(text) {
  return text.replace(/“[^”]*(?:”|$)|「[^」]*(?:」|$)|‘[^’]*(?:’|$)|"[^"]*(?:"|$)|`[^`]*(?:`|$)/g, '')
}

export function commandClauses(text) {
  const normalized = text.normalize('NFKC')
  const quotes = []
  const masked = normalized.replace(/“[^”]*(?:”|$)|「[^」]*(?:」|$)|‘[^’]*(?:’|$)|"[^"]*(?:"|$)|`[^`]*(?:`|$)/g, quote => `\uE000${quotes.push(quote) - 1}\uE001`)
  const restore = part => part.replace(/\uE000(\d+)\uE001/g, (_, i) => quotes[i]).trim()
  return masked.split(/[，,。；;！？?!\n]|(?:但是|不过|而是|改为|改成|只要|只需|只用|而要)|但(?=请|帮|给|先|我|要|只|按|算|求|画|写)|只(?=计算|统计|算|求|画|绘|解释|核对)/u)
    .flatMap(part => isNegativeCommand(restore(part)) ? [part] :
      part.split(/(?:再|并)(?=给|提供|把|将|写入|放到|存到|帮我|请|替我|推荐|解释|解读)/u))
    .map(restore).filter(Boolean)
}

export function isNegativeCommand(text) {
  const plain = unquotedCommand(text)
  return /^(?:(?:请|麻烦|能否|能不能|可以|你|我|帮我|先|暂时|这次|目前)\s*)*(?:不要|别|不用|无需|无须|不必|暂不|先不|不想|不打算|不需要|不可以|不能|不是(?:要|让|叫|请)?)(?!只)/.test(plain)
}

export function isExplanation(text) {
  return /为什么|为何|原理|定义|意思|是什么|(?:怎么|怎样|如何)(?:画|绘|算|计|分组|统计|理解|解释|读|看|放|写|保存|添加)|怎么选|怎么看|区别|解释(?:一下)?|讲讲|请教|举例|概念|含义/.test(unquotedCommand(text))
}

// Assess the current instruction only. Selected text and earlier turns are reference material.
export function needsDirections(text) {
  const parts = commandClauses(text)
  return parts.some((part, i) => {
      const request = unquotedCommand(part)
      if (isNegativeCommand(part)) return false
      const previous = unquotedCommand(parts[i-1] || '')
      const implementsMethod = implementsSpecifiedMethod.test(request) ||
        (!isNegativeCommand(previous) && !/写|生成|实现|解答|求解/.test(previous) &&
          implementsSpecifiedMethod.test(previous + '，' + request))
      if (/^(?:我(?:想|准备|打算|已经|计划|暂定|选择|选了|用|采用|决定|倾向)|按(?:照)?我|保留).{0,30}(?:依据|理由|对吗|可以吗|合适吗|合理吗|怎么样|是否|核对|检查|验证)/.test(request) &&
        !/(?:替我|代我|帮我|给我|推荐).{0,12}(?:选|决定|给出|方案|方向|思路)/.test(request)) return false
      if (/(?:为什么|原理|定义|概念|含义|意思|区别|是什么)/.test(request) && !/(?:本题|这道题|这题|第\s*[一二三四五六七八九十\d]+\s*问).{0,18}(?:方法|方案|思路|方向)/.test(request)) return false
      return asksHowToSolve.test(request) || asksForChoice.test(request) ||
        /(?:本题|这道题|这题|第\s*[一二三四五六七八九十\d]+\s*问).{0,18}(?:有哪些|可以用哪些|能用哪些|推荐|该用什么|应该用什么).{0,12}(?:模型|方法|算法|假设|指标|变量|权重|方案)|(?:给我|列出|推荐|提供).{0,12}(?:适合|适用于).{0,12}(?:本题|这道题|这题|第\s*[一二三四五六七八九十\d]+\s*问).{0,12}(?:模型|方法|算法|方案)|(?:还有没有|有没有|还能用哪些|其他什么)(?:别的|其他|不同的)?(?:建模)?(?:方法|方案|思路|解法)|(?:我该|我应该|你帮我)(?:怎么|如何)(?:挑选|选择|选|定|确定)(?:模型|方法|算法|假设|指标|变量|权重|方案)/.test(request) ||
        asksForDirections.test(request) || /(?:不知道|没想好|想不出|没思路).{0,18}(?:该|要|能|可以)?(?:怎么|如何)(?:做|解|建模)|(?:本题|这道题|这题|第\s*[一二三四五六七八九十\d]+\s*问).{0,16}(?:能否|可不可以|可以|能不能)?(?:给点|指点|启发一下|从哪里入手|从哪儿入手|从哪开始|从什么角度|哪些切入点)|(?:给点|指点|推荐|提供).{0,12}(?:切入点|解题办法)|(?:帮我|请|麻烦|能不能|可不可以).{0,8}(?:把|将).{0,12}(?:本题|这道题|这题|第\s*[一二三四五六七八九十\d]+\s*问).{0,12}(?:做完|解出来|做出来|完成|解决)/.test(request) || (asksToSolve.test(request) &&
          !(implementsMethod && /代码|程序|Python/i.test(request)))
  })
}
