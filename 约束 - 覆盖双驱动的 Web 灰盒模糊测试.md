# 约束-覆盖双驱动的 Web 灰盒模糊测试

## 绪论

### 研究背景及意义

Web 应用已成为现代数字基础设施的核心组成部分，全球互联网用户数量已达 53 亿，占全球人口的 65.7%，而 Web 技术是通过互联网提供服务的支柱。然而，Web 应用的安全问题日益严重，每年因 Web 漏洞导致的经济损失数以亿计。传统的 Web 安全测试方法，如静态代码分析和黑盒扫描，虽然在一定程度上能够发现漏洞，但都存在明显的局限性。

对于白盒测试需获取应用源码并进行插桩，对闭源Web应用不适用，并且这些方法大多利用约束求解以及符号执行和混合执行的组合 \[3\]\[4\] 来识别易受攻击的代码语句。尽管其方法很复杂，其局限性在于计算要求高的约束求解器。黑盒扫描依赖预定义的漏洞特征库，难以发现未知漏洞，误报率高。手工测试成本高、效率低，无法满足大规模 Web 应用的测试需求。

图 1‑1 白盒测试组合流程

模糊测试作为一种自动化的软件测试技术，在发现安全漏洞方面展现出巨大潜力。特别是灰盒模糊测试，它结合了黑盒测试的易用性和白盒测试的精准性，通过收集程序执行过程中的反馈信息来指导测试用例的生成和变异\[1\]。然而，现有的 Web 灰盒模糊测试方法仍然面临诸多挑战。随着AFL (American Fuzzy Lop) 的推出\[2\]，一个专门用于发现程序中的安全漏洞和崩溃的工具。它通过智能地生成和变异输入数据来测试程序的边界条件。AFL 的核心优势在于其基于覆盖率引导的智能模糊测试方法。与传统的随机测试不同，AFL 会监控程序执行路径，优先保留那些能够触发新代码路径的测试用例。

在二进制模糊测试中，程序不仅作为测试目标，而且是执行对象。但是对于Web应用程序，Web 应用程序进行模糊测试时，包含三个组件：Web 服务器，用于接收并解析用户的HTTP 请求；Web 应用程序运行时环境，用于使用来自 Web 服务器的输入生成响应；以及数据存储和本地执行器,用于数据储存和执行系统命令、调用外部程序。对于大多数 Web 应用程序而言，Web 应用程序运行环境可分为两个组件：Web 应用程序代码和代码的执行环境（例如，代码解释器或虚拟环境）。相比于二进制模糊测试，二进制模糊测试包含了多个组件，这对于漏洞测试是一个巨大的挑战

图 1‑2 Web应用程序组件

## 约束路径发现

对于Web表单，不同变量存在一定依赖性。例如，用户名和密码存在依赖性，SQL查询语句Select id ,username from user;中，对于id和username存在关联性。关联性约束只是其中一种，还存在这各种逻辑连接，条件连接等关联。例如要求输入的密码长度必须满足其密码策略，长度必须大于10。

语义约束提取：语义约束反映了 Web 应用的业务逻辑和功能需求。本研究提出了基于 FERG（表单实体关系图）的语义约束提取方法。将被动学习和主动学习融入上述 FERG 约束提取流程，核心是 “被动挖掘初始约束，主动验证补充，迭代优化”，解决单一方法 “约束不全”“验证不足” 的问题。

**图 1‑3 约束生成流程**

**被动学习**

对 JS 验证函数进行控制流分析，提取条件判断模式（如if (startDate > endDate) {error}，生成 “startDate ≤ endDate” 约束）；对数据库字段进行跟踪，发现字段关联（如user_id与address_id频繁共现，生成 “address_id 依赖 user_id” 约束）。

**FERG 自动构建**

节点初始化：提取所有表单字段、数据库字段作为节点；边生成：基于关联规则挖掘（Apriori）计算字段间的依赖强度（如手机号码和验证码support(phone, code)=0.95 → 建立强依赖边）；权重赋值：用信息增益（IG）计算边的重要性（“验证码依赖手机号”的 IG=0.8为高优先级约束）。其中边的权重采用余弦相似度方法来计算。

**主动学习添加约束**

验证被动学习的约束有效性，补充遗漏约束，修正错误约束。主动查询策略（测试用例生成）基于 FERG 的约束权重和未覆盖关系，生成针对性测试用例，触发服务器反馈。对于约束验证，违反被动学习约束（如“验证码 = 5 位”），验证服务器是否返回错误（确认约束有效性）；约束探索用例，针对 FERG 中 “弱关联边”（如email与address，support=0.3），生成字段取值组合（如 “不同 email + 相同 address”），观察服务器响应是否隐含约束；优先级排序：采用 “不确定性采样”，优先选择约束可信度低、影响范围大的字段组合。

对于旅行出发地点，目的地点，出发时间，到达时间其测试主要步骤：

生成等价查询（表单提交请求）：

查询 1（否定假设）：From=Paris, To=Berlin, Travel dates 1=2024-03-10, Travel dates 2=2024-03-05（返回日期早于出发日期）；

查询 2（遵从假设）：From=Paris, To=Berlin, Travel dates 1=2024-03-10, Travel dates 2=2024-03-15（返回日期晚于出发日期）；

复用协同反例：从同类旅游表单的反例库中复用 “Travel dates 2=2024-03-01 < Travel dates 1=2024-03-05 反馈‘返回日期不能早于出发日期’” 的反例，优先验证，避免重复提交；

执行查询：提交表单。 查询 1 反馈：“返回日期不能早于出发日期”；查询 2 反馈：提交成功。

1.  约束可信度计算

优先级排序，采用 “不确定性采样”（Uncertainty Sampling），优先选择约束可信度低、影响范围大的字段组合来进行验证。“约束可信度”是被动学习阶段对提取的约束“真实性”的量化评估，可信度越低，该约束越可能是虚假约束（如误判的字段依赖）或需验证的隐式约束，越需要通过主动学习测试用例验证。

可信度分数（C）取值\[0,1\] ， 越接近 0，可信度越低。

其中n为数据源类型数目，为该数据源可信权重，为目标约束的支持指标。

例如以下4类被动学习数据源的可靠性：

表 1‑0‑1 示例数据源可靠性

|     |     |     |
| --- | --- | --- |
| **数据源类型** | **可信度权重（W）** | **支持度指标（S）** |
| 数据库 | 0.4 | 数据库字段联动出现频次 |
| API 文档 | 0.3 | 约束在 API 响应中的验证通过率 |
| JavaScript 验证逻辑 | 0.2 | 验证函数的执行覆盖率 |
| 历史交互日志 | 0.1 | 字段组合的共现概率 |

1.  影响范围的量化

影响范围分数（I）的取值范围为\[0,1\]，I越接近 1，影响范围越大。计算时结合 FERG 的拓扑结构和业务权重：

表 1‑2 范围量化

|     |     |     |
| --- | --- | --- |
| **量化指标** | **权重**（Wi） | **计算方法** |
| 关联节点数 | 0.5 | 该约束涉及的 FERG 节点数 / FERG 总节点数 |
| 业务关键度 | 0.3 | 约束涉及的业务流程权重<br><br>（核心流程 = 1.0，次要流程 = 0.5，辅助流程 = 0.2） |
| 数据敏感度 | 0.2 | 字段的敏感等级（高敏感 = 1.0，如金额，手机号；中敏感 = 0.5；低敏感 = 0.2） |

1.  综合得分计算：

- α：可信度权重（控制 “不确定性” 的优先级）。
- β：影响范围权重（控制 “重要性” 的优先级），β=1−α；
- (1−C)：可信度越低，该项值越大，得分越高；
- I：影响范围越大，该项值越大，得分越高。

得分越高的约束将优先组合处理。用最少的测试用例验证关键约束，提升主动学习效率；避免浪费资源在 “已确定”（高可信度）或 “不重要”（小影响范围）的字段组合上；

**反馈解析与约束更新**

有效约束确认：若测试用例触发 “验证码需 6 位” 错误，确认 “验证码长度 = 6” 约束，更新 FERG 边权重；

隐式约束补充：若测试用例 “startDate=2025-10-01，endDate=2025-09-01” 返回错误则补充“startDate ≤ endDate”约束，添加 FERG 关联边；

错误约束修正：若测试用例 “金额 = 3000”（被动学习约束为 “≤1000”）未返回错误则修正约束为 “金额≤5000”，调整 FERG 边权重。

主动学习终止条件：连续 N 轮（如 N=5）未发现新约束，或约束覆盖率≥95%（覆盖 FERG 中所有强依赖边）。

## 模糊测试

传统黑盒扫描器通过使用手动策划的漏洞诱发输入列表来实现，显著降低了黑盒扫描器探索Web应用程序输入空间的能力，并可能导致误报。提出了灰盒覆盖引导模糊测试的方法。

## Fault Escalator（故障升级）

在二进制漏洞中探测故障中，崩溃通常来自**内存安全错误**（缓冲区溢出、UAF、越界写读等）这些直接破坏程序地址空间导致内核信号（SIGSEGV）。而在Web应用程序，崩溃来自**外部解析器报告的解析/语法错误**（SQL、shell 等），原本情况下这些只是文本错误/返回码，不会导致进程崩溃，Witcher 主动把它“升级”为崩溃以便被模糊器识别。

1.  在数据库客户端层或 shell 执行入口处做 hook（拦截返回/解析过程）。
2.  检查外部解析器返回（或 stderr/stdout）是否包含“SQL syntax error”、“parse error”、shell parse failure 的标志字符串或错误码。
3.  若检测到可疑错误，则触发崩溃，并使模糊器记录。

### SQL注入

使用LD_PRELOAD来挂钩libc库中的recv()函数，该函数用于与数据库通信。每当来自数据库的任何响应包含SQL语法错误消息时，则会触发分段错误。

Recv钩子

每次 PHP 传输MySQL/PostgreSQL的SQL语句执行后返回结果时，检查是否包含报错信息，如果包含则触发段错误。

Send钩子

把 PHP 发往数据库的原始 SQL语句记录下来，方便事后对比“哪条 SQL 触发了语法错误”

例如，一个执行mysqli_query(\\$con,"SELECT ID from tbl where ID=". \\$\_GET\['id'\])的PHP应用程序，当模糊测试器将id=1'设置为一个输入，由于单引号导致了一个格式不正确的SQL语句。当页面执行SQL语句时，SQL解析器会返回一个解析错误，该错误被"Fault Escalator"拦截并升级为模糊器检测到的分段错误。这样的返回有利于AFL探测，因为在之前AFL是常用于二进制漏洞挖掘的。

### 命令执行

使用dash的命令解析器实现了故障升级。dash在大多数Linux系统上替代了/bin/sh。当应用程序执行shell命令时，Linux会使用/bin/sh以及其较小的替代品dash。exec()、system()或passthru()的PHP脚本将会调用/bin/sh，这意味着dash会解析并运行该命令。在系统中将dash的解析错误替换为了分段错误如果应用程序使用未经过滤的用户输入创建SQL或shell命令，那么模糊器输入的随机数据会导致解析错误并触发分段错误。

**execv\*钩子**

如果 PHP 调用 /bin/sh、dash、mysql 等，把完整命令行记录下来，后续分析是否成功注入 shell 命令

### 进程通信

当检测到故障时，系统可以通过共享内存与 AFL 进程通信 。这种通信机制使得：

- 目标进程检测到漏洞时能立即通知模糊测试器
- AFL可以及时保存触发漏洞的测试用例
- 避免重复测试已知触发漏洞的输入
- 提高模糊测试的效率和针对性

## Request Crawler（Reqr，请求爬虫）

自动发现应用所有（或尽可能多的）HTTP 请求端点、参数名与典型参数值，生成高质量的 seed 与字典，喂给 fuzzer 中AFL模块以大幅缩短“找到变量名/格式”的探索时间。

1.  **渲染页面并抓取请求（Puppeteer）**

Reqr使Node.js的库Puppeteer（控制 Chromium） 来加载页面、登录，并渲染客户端 JavaScript。这样它能看到那些纯静态爬虫看不到、需要在浏览器中由 JS 动态生成的表单/请求/接口（例如单页应用、AJAX 请求等）。爬虫同时通过浏览器的 network API 监听并记录所有发出的 HTTP 请求。

1.  **静态分析渲染HTML**

页面加载后，Reqr 对渲染完成网站做静态分析，识别出可能构成请求的元素：&lt;form&gt;、&lt;a&gt;、XHR/fetch 调用点（通过监听或分析内联脚本）、按钮、输入字段等。从这些元素里抽出**参数名**（input 的 name、query string 的键、header 字段、cookie 等）和**默认/占位值**。

1.  **模拟用户交互（系统化 + 随机）**

为了触发更多路径（例如按钮显示隐藏的表单、动态生成的内容），Reqr 一方面**系统性地**对页面上可交互元素进行事件触发（点击、输入、提交等）；另一方面引入随机事件（使用像 Gremlins 这样的随机事件工具）对页面做广度探索，避免漏掉需要特殊操作才能出现的请求。

1.  **记录与汇总请求信息**

Reqr 将捕获到的每个请求（包含 URL、method、headers、body、cookies、表单字段名字和值示例）写入一个结构化文。这个文件随后被 Witcher 用于两个地方：

a) **生成 fuzzer 的初始 seeds**

b) **构建模糊测试器的字典。**

1.  **处理登录和会话**

如果目标需要登录，Reqr 会使用提供的凭证和指定登录 URL 自动登录并保存 session（cookie），后续的爬取与生成的 seeds 会携带这些 session，以保证 fuzzing 能在已认证上下文下进行。

## American Fuzzy Lop（AFL）

AFL是一款面向安全的覆盖引导型模糊测试（coverage-guided fuzzing）工具，被广泛用于自动挖掘软件漏洞。它通过遗传算法不断变异输入，并结合轻量级动态插桩实时监测代码覆盖率，从而高效地发现能触发新执行路径或导致崩溃的测试用例。

Witcher 扩展了AFL模糊测试器，为其添加了 Web 应用特定的功能。修改后的 AFL 引擎 (afl-fuzz.c) 包含了支持 HTTP 的变异和 Web 协议处理能力，同时保留了 AFL 经过验证的覆盖引导方法。

整体算法可以概括为：

1.  将用户提供的初始测试用例加载到队列中
2.  从队列中获取下一个输入文件
3.  尝试将测试用例修剪为保留行为的最小大小
4.  使用各种模糊测试策略反复更改文件
5.  如果任何突变产生检测记录的新状态转换，请在队列中添加为新条目
6.  重复步骤 2-5

在系统中将请求爬虫生成的seed和字典用于参数变异，来发现Web中可能的新的执行路径

### 确定性突变

在确定性阶段，AFL 对每个输入应用一系列系统转换。这些包括：

|     |     |
| --- | --- |
| 阶段  | 描述  |
| STAGE_FLIP1 | 位翻转，一次 1 位 |
| STAGE_FLIP2 | 位翻转，2 个连续位 |
| STAGE_FLIP4 | 位翻转，4 个连续位 |
| STAGE_FLIP8 | 位翻转，一次 8 位（字节） |
| STAGE_FLIP16 | 位翻转，一次 16 位（字） |
| STAGE_FLIP32 | 位翻转，一次 32 位 （dword） |
| STAGE_ARITH8 | 对 8 位值进行算术运算 |
| STAGE_ARITH16 | 对 16 位值的算术运算 |
| STAGE_ARITH32 | 对 32 位值的算术运算 |
| STAGE_INTEREST8 | 将字节替换为感兴趣的值 |
| STAGE_INTEREST16 | 用有趣的值替换单词 |
| STAGE_INTEREST32 | 将 dwords 替换为有趣的值 |
| STAGE_EXTRAS_UO | 插入字典标记（用户定义） |
| STAGE_EXTRAS_UI | 使用字典令牌覆盖（用户定义） |
| STAGE_EXTRAS_AO | 插入字典标记（自动） |

### Havoc突变

确定性突变后，AFL 进入浩劫阶段，它应用随机转换组合（随机叠加小改动）例如叠加位翻转、算术、字典、块删除/插入、字节打乱等

### 拼接

如果 havoc 找不到新路径，AFL 将尝试拼接，它将队列中的两个测试用例组合在一起。

1.  从队列中选择另一个测试用例
2.  识别当前测试用例与所选测试用例之间的差异
3.  合并两个测试用例中的部分
4.  对剪接结果应用破坏突变，拼接结果送进havoc步骤进行随机转换

### AFL探测SQL注入过程

这段代码里存在 3 个独立的 SQL 注入漏洞，均因用户输入直接被拼接进 SQL 语句且仅对 值部分 做了转义，却未对标识符（表名、列名）做任何过滤或白名单校验。第一个漏洞存在于添加功能中。成功的攻击需要在ptype字段的前半部分发生变化。第二个漏洞出现在更新代码中。为了利用这个漏洞，攻击者必须发现更新操作，并使用ptype字段的color部分来利用漏洞。最后一个漏洞需要使用添加和更新功能，因为更新代码要求数据库中必须存在pid，但对pid的格式没有施加任何限制。

AFL的作用则是去发现这些触发漏洞的参数并用特定的值触发错误，这样就可以发现疑似为SQL注入的请求。

1.  <?  
2.  $pid = $\_GET\['pid'\];  
3.  $act = $\_GET\["act"\]; ?>  
4.  &lt;input name="pid" value="<?= $pid ?&gt;">  
5.  &lt;input name="pname" value="<?=get_name($pid)?&gt;">  
6.  &lt;select name="ptype"&gt;  
7.  &lt;option value="dog_red"&gt;Red Dog&lt;/option&gt;  
8.  &lt;option value="dog_grey"&gt;Grey Dog&lt;/option&gt;  
9.  &lt;/select&gt;  
10. &lt;input type="hidden" name="act" value="a"/&gt;  
11. <?php  
12. $pname = $\_GET\["pname"\];  
13. $inp = explode('\_', $\_GET\["ptype"\]);  
14. $tab = $inp\[0\];  
15. $c = $inp\[1\];  
16. $pid = isset($pid) ? $pid : uniqid();  
17. **if** (count($inp) >= 2 && $act == "a") {  
18.     $pid = $conn->real_escape_string($pid);  
19.     $pname = $conn->real_escape_string($pname);  
20.     $c = $conn->real_escape_string($c);  
21.     $sql = "INSERT into {$tab}(id,pname,color)";  
22.     $sql .= "VALUES ('{$pid}','{$pname}','{$c}')";  
23.     $ret = mysqli_query($conn, $sql);  
24. } **else** **if** (count($inp) >= 2 && $act == "u") { //TBD  
25.     **if** (get_name($pid) != null) {  
26.         $sql = "UPDATE dog SET color='{$c}'";  
27.         $sql = "WHERE id = '{$pid}'";  
28.         $ret = mysqli_query($conn, $sql);  
29.     }  
30. }  
31. ?>  

步骤一：Request Crawler发现参数pid，pname，ptype将这些信息生成初始种子和字典。

步骤二：AFL探测

1.  初始种子： GET /mini.php?pid=1&act=a&ptype=dog_red 基线bitmap建立（用于去除噪声）
2.  bit-flip：比特位翻转例如： dog_red→eog_red发送HTTP请求GET /mini.php?pid=1&act=a&ptype=eog_red 发送后通过覆盖率差分到了2 个新边，然后将此请求信息加入队列。
3.  havoc+字典 ：插入 ' GET /mini.php?pid=1&act=a&ptype=dog'\_red后发现SQL 语法错误。

通过AFL探测发现了Web应用程序崩溃，则当前请求为可疑漏洞请求。

## Coverage Accountant（覆盖率核算）

**目标：** 只把“对 Web 应用业务代码有意义的执行信息”反馈给覆盖引导模糊器，去除解释器/运行时本身产生的大量噪声覆盖，从而让 fuzzer 更专注地探索应用逻辑路径。

例子只关注PHP+MySQL场景，代码和命令均可直接复制运行。

Zend Engine 是 PHP 的执行内核（interpreter/VM + runtime）。它负责把 PHP 源码变成可以执行的低级指令（opcode），管理运行时内存与变量生命周期，调度函数/类/扩展，处理请求生命周期，并提供给扩展（extension）和 SAPI（Server API）一组 C 级 API。

- 编译：PHP 源码 → 词法/语法解析 → AST → opcode（op_array）
- 执行：Zend VM 执行 opcode，维护执行栈/执行上下文（execute_data）
- 运行时：变量、哈希表、内存分配、垃圾回收、符号表、类/函数表管理
- 扩展：提供 C API 供扩展实现新的函数/类/资源

### 向 PHP Zend引擎源码中插入自定义追踪逻辑的补丁。

文件 /var/www/html/mini.php中存在这id参数传参，其作用于第3行的MySQL查询语句，并且可见这查询语句存在这SQL注入漏洞。

1.  <?php  
2.  $id = $\_GET\['id'\]; 
3.  mysqli_query($conn, "SELECT \* FROM user WHERE id=$id"); 
4.  ?>  

对于PHP解释器，只有第2～3行属于“Web 应用逻辑”；其余都是解释器内部。

在 PHP 解释器里插入代码用于模拟二进制动态插桩。源码Zend/zend_vm_execute.h 的 execute_ex() 开头插入：

1.  void witcher_cov_update(uint32_t line, uint8_t opcode) { 
2.      uint32_t hash = crc32c(file_id, line, opcode);   // 0x1C3D... 
3.      shared_mem\[hash & 0xFFFF\]++;          //AFL格式位图  
4.  }  

1.  file_id（“哪个源文件”）文件唯一表示

PHP：在编译阶段 Zend/zend_compile.c 会给每个被编译的文件计算一次 32-bit 哈希（CG(compiled_filename_hash)）。唯一标识当前正在执行的 .php 文件。

1.  line（“文件里第几行”）

每条字节码（opline）里自带 opline->lineno，由 PHP 的词法分析器在解析时填写，与源码行号一一对应。

1.  opcode（“这一行具体干什么”）

解释器完成对脚本代码的分析，会将它们生成可以直接运行的中间代码（操作码，Operator Code, opcode）。是字节码结构体里的 opline->opcode，一个 0-255 的枚举值，代表“当前这条指令的操作类型”。

PHP 内部把源码拆成几十种基本操作，以下列举部分：

|     |     |
| --- | --- |
| opcode枚举名 | 人类可读含义 |
| ZEND_ASSIGN | 变量赋值 |
| ZEND_SEND_VAL | 把值压入函数参数栈 |
| ZEND_DO_ICALL | 调用内部函数（如 mysqli_query） |

比如如下代码转换为opcode：

1\. 第2行 $id = $\_GET\['id'\];

2\. → 编译后产生两条字节码：

3\. FETCH_R $\_GET\['id'\] 然后 ZEND_ASSIGN $id

重新编译 PHP → 得到修改后的PHP解释器/usr/local/bin/php_cov。

步骤一：发一条“空请求”采集解释器空输入时的AFL位图块数量。

1\. $ php_cov -r mini.php

2\. 请求：GET /mini.php不带任何参数

此时解释器共触发 12017 个基本块（PHP 启动、词法、语法、mysqli 扩展初始化等）。

Coverage Accountant会把这 12017 个块的位图保存为 B_base.bin。

步骤二：正式 fuzz，带参数请求

1\. 请求：

2\. GET /mini.php?id=1' OR SLEEP(5)-- -

这条输入会让PHP走到第2行（取参数）和第3行（SQL语句）。

解释器仍会执行12019 个块（相比空请求多了2个块：处理字符串拼接、调用 mysqli_query）。

第三步：差分过滤：只保留“Web 脚本块”

Coverage Accountant 在回写 AFL 前执行：

1.  B_cur   = load_bitmap("current.bin")      # 12 019 块  
2.  B_base  = load_bitmap("base.bin")         # 12 017 块  
3.  B_web   = B_cur & (~B_base)               # 位图差分  

结果：

仅2个新位被置 1，对应

1\. (line=2, opcode=ZEND_ASSIGN)

2\. (line=3, opcode=ZEND_SEND_VAL)

其余12017个“解释器噪声”被完全屏蔽。

AFL 看到的覆盖fuzzer 日志：

1\. id=000001, orig_in=seed, bitmap_bits=2 <-- 只有2个新位

2\. AFL认为“这条输入探索了新的 Web 应用路径”，于是把它加入队列继续变异。

如果改用未差分的位图，AFL 会收到 12 019 个新位，队列瞬间爆炸，根本无法聚焦脚本逻辑。

Coverage Accountant 通过“在 PHP 字节码循环里插 1行哈希 → 空请求做基线 → 位图差分”就把12017 个解释器块全部消掉，让 AFL 只跟踪2 行 Web 脚本的覆盖变化，无需源码，却达到了与动态二进制插桩一样的“只看目标模块”效果。

## 参考文献

1.  van Rooij O, Charalambous M A, Kaizer D, et al. webfuzz: Grey-box fuzzing for web applications\[C\]//European Symposium on Research in Computer Security. Cham: Springer International Publishing, 2021: 152-172.
2.  Zalewski, M.: More about AFL - AFL 2.53b documentation (2019). https://afl-1.readthedocs.io/en/latest/about_afl.html
3.  Alhuzali, A., Gjomemo, R., Eshete, B., Venkatakrishnan, V.: NAVEX: precise and scalable exploit generation for dynamic web applications. In: 27th USENIX Security Symposium (2018)
4.  Artzi, S., et al.: Finding bugs in web applications using dynamic test generation and explicit-state model checking. IEEE Trans. Softw. Eng. **36**, 474–494 (2010)
5.  Alian P, Nashid N, Shahbandeh M, et al. Semantic constraint inference for web form test generation\[C\]//Proceedings of the 33rd ACM SIGSOFT International Symposium on Software Testing and Analysis. 2024: 932-944.