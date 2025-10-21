import { JSDOM } from 'jsdom';
import FuzzySet from 'fuzzyset';

// 语义词典：标准字段名 → 可能的字段名列表
const SEMANTIC_FIELD_MAP = {
    username: [
        'username', 'user', 'loginname', 'account',
        'user_name', 'userId', 'userid', 'nick', 'nickname', 'login_id', 'login'
    ],
    password: [
        'password', 'pwd', 'passwd', 'pass', 'pswd', 'passcode',
        'pass_word', 'secret', 'loginPassword', 'userPassword'
    ],
    phone: [
        'phone', 'mobile', 'tel', 'phonenumber',
        'phoneNumber', 'mobileNumber', 'cell', 'cellphone', 'contact'
    ],
    email: [
        'email', 'mail', 'e_mail', 'userEmail',
        'emailAddress', 'contactEmail', 'mailbox'
    ],
    date: [
        'date', 'time', 'begin', 'start', 'end', 'from', 'to',
        'created', 'updated', 'modified', 'timestamp', 'birthday',
        'dob', 'eventDate', 'deadline'
    ],
    address: [
        'address', 'addr', 'location', 'residence', 'homeAddress', 'contactAddress'
    ],
    city: [
        'city', 'town', 'municipality', 'village', 'metro'
    ],
    country: [
        'country', 'nation', 'state', 'region', 'territory'
    ],
    zipcode: [
        'zipcode', 'postalcode', 'zip', 'post', 'pin'
    ],
    gender: [
        'gender', 'sex', 'male', 'female', 'm', 'f', 'userGender'
    ],
    id: [
        'id', 'userId', 'uid', 'uuid', 'identity', 'identityNumber', 'idCard'
    ],
    amount: [
        'amount', 'total', 'price', 'cost', 'value', 'sum'
    ],
    status: [
        'status', 'state', 'flag', 'active', 'enabled', 'disabled'
    ],
    role: [
        'role', 'type', 'userType', 'permission', 'level'
    ]
};

// 构建模糊匹配器
const fuzzyMatchers = {};
for (const [standard, variants] of Object.entries(SEMANTIC_FIELD_MAP)) {
    fuzzyMatchers[standard] = FuzzySet(variants);
}

// 正则模板
const PHONE_REGEX = /^1[3-9]\d{9}$/; // 中国手机号
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/; // 邮箱
const URL_REGEX = /^https?:\/\/.+/; // URL
const USERNAME_REGEX = /^[a-zA-Z0-9_]{3,20}$/; // 用户名，3-20位字母、数字、下划线
const PASSWORD_REGEX = /^[\S]{6,20}$/; // 密码，6-20位非空字符
const ZIPCODE_REGEX = /^\d{5,6}$/; // 邮政编码，5或6位数字
const IDCARD_REGEX = /^\d{15}|\d{18}$/; // 中国身份证号（简单校验）
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/; // 日期，格式 YYYY-MM-DD
const DATETIME_REGEX = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/; // 日期时间
const IP_REGEX = /^(25[0-5]|2[0-4]\d|1\d{2}|[1-9]?\d)(\.(25[0-5]|2[0-4]\d|1\d{2}|[1-9]?\d)){3}$/; // IPv4
const HEX_COLOR_REGEX = /^#?([a-fA-F0-9]{6}|[a-fA-F0-9]{3})$/; // 16进制颜色
const CREDIT_CARD_REGEX = /^\d{13,19}$/; // 信用卡号（仅数字长度校验）
const CVV_REGEX = /^\d{3,4}$/; // 信用卡安全码
const URL_PATH_REGEX = /^\/[a-zA-Z0-9_\-\/]*$/; // URL路径
const BOOLEAN_REGEX = /^(true|false|1|0)$/; // 布尔值
const FLOAT_REGEX = /^-?\d+(\.\d+)?$/; // 浮点数
const INT_REGEX = /^-?\d+$/; // 整数
const IPV6_REGEX = /^(([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}|::1)$/; // IPv6（简单版）
const HEX_REGEX = /^[0-9a-fA-F]+$/; // 十六进制数字

class FERGModule {
    constructor() {
        this.graph = new Map(); // 字段图：{ field: { constraints: [], edges: Map() } }
        this.constraints = new Map(); // 约束库：{ id: { expr, type, support, confidence, source } }
        this.fieldStats = new Map(); // 字段共现统计
    }
    
    normalizeFieldName(fieldName) {
        const lower = fieldName.toLowerCase();
        for (const [standard, matcher] of Object.entries(fuzzyMatchers)) {
            const result = matcher.get(lower);
            if (result && result[0][0] > 0.8) return standard;
        }
        return null;
    }
    
    // 被动学习入口
    extractConstraintsFromHTML(html) {
        const dom = new JSDOM(html);
        const doc = dom.window.document;

        const constraints = [];

        const cid = (() => {
            let c = 0;
            return () => `html_${++c}`;
        })();

        const inputs = Array.from(doc.querySelectorAll('input, select, textarea'));

        inputs.forEach(el => {
            const rawName = el.name || el.id;
            if (!rawName) return;

            const standardName = this.normalizeFieldName(rawName);
            const name = rawName; // 保留原始字段名
            const type = el.type || el.tagName.toLowerCase();

            // 1. 必填约束
            if (el.required) {
                constraints.push({
                    id: cid(),
                    expr: `${name} != ""`,
                    type: 'required',
                    source: 'html',
                    field: name,
                    standardField: standardName,
                    confidence: 0.95
                });
            }

            // 2. 长度约束
            // 2. 长度约束 - 改进版本
            if (el.minLength && el.minLength > 0) {
                constraints.push({
                    id: cid(),
                    expr: `${name}.length >= ${el.minLength}`,
                    type: 'length',
                    source: 'html',
                    field: name,
                    standardField: standardName,
                    confidence: 0.95
                });
            }
            if (el.maxLength && el.maxLength > 0) {
                constraints.push({
                    id: cid(),
                    expr: `${name}.length <= ${el.maxLength}`,
                    type: 'length',
                    source: 'html',
                    field: name,
                    standardField: standardName,
                    confidence: 0.95
                });
            }

            // 3. 范围约束
            // 3. 范围约束 - 改进版本
            if (el.hasAttribute('min') && el.getAttribute('min') !== '') {
                constraints.push({
                    id: cid(),
                    expr: `${name} >= ${el.getAttribute('min')}`,
                    type: 'range',
                    source: 'html',
                    field: name,
                    standardField: standardName,
                    confidence: 0.95
                });
            }
            if (el.hasAttribute('max') && el.getAttribute('max') !== '') {
                constraints.push({
                    id: cid(),
                    expr: `${name} <= ${el.getAttribute('max')}`,
                    type: 'range',
                    source: 'html',
                    field: name,
                    standardField: standardName,
                    confidence: 0.95
                });
            }

            // 4. 模式/格式约束
            if (el.pattern) {
                constraints.push({
                    id: cid(),
                    expr: `${name}.match(/${el.pattern}/)`,
                    type: 'pattern',
                    source: 'html',
                    field: name,
                    standardField: standardName,
                    confidence: 0.95
                });
            }

            // 5. 语义格式约束（基于标准字段名 + 正则模板）
            const FORMAT_MAP = {
                email: 'EMAIL_REGEX',
                phone: 'PHONE_REGEX',
                url: 'URL_REGEX',
                username: 'USERNAME_REGEX',
                password: 'PASSWORD_REGEX',
                zipcode: 'ZIPCODE_REGEX',
                idcard: 'IDCARD_REGEX',
                date: 'DATE_REGEX',
                datetime: 'DATETIME_REGEX',
                ipv4: 'IP_REGEX',
                ipv6: 'IPV6_REGEX',
                color: 'HEX_COLOR_REGEX',
                float: 'FLOAT_REGEX',
                int: 'INT_REGEX',
                boolean: 'BOOLEAN_REGEX'
            };

            if (FORMAT_MAP[standardName]) {
                constraints.push({
                    id: cid(),
                    expr: `${name}.match(${FORMAT_MAP[standardName]})`,
                    type: 'format',
                    source: 'html',
                    field: name,
                    standardField: standardName,
                    confidence: 0.9
                });
            } else if (standardName === 'password') {
                // 默认密码长度约束
                constraints.push({
                    id: cid(),
                    expr: `${name}.length >= 8`,
                    type: 'length',
                    source: 'html',
                    field: name,
                    standardField: standardName,
                    confidence: 0.9
                });
            }

            // 6. 枚举约束（select）
            if (type === 'select') {
                const options = Array.from(el.querySelectorAll('option'))
                    .map(opt => opt.value)
                    .filter(v => v !== '');
                if (options.length > 0) {
                    constraints.push({
                        id: cid(),
                        expr: `[${options.map(o => `'${o}'`).join(',')}].includes(${name})`,
                        type: 'enum',
                        source: 'html',
                        field: name,
                        standardField: standardName,
                        confidence: 0.95
                    });
                }
            }
        });

        // 7. 日期字段顺序约束
        const dateFields = inputs.filter(el => {
            const name = el.name || el.id;
            return el.type === 'date' || this.normalizeFieldName(name) === 'date';
        });

        if (dateFields.length >= 2) {
            const [start, end] = [dateFields[0], dateFields[1]];
            const startName = start.name || start.id;
            const endName = end.name || end.id;
            if (startName && endName) {
                constraints.push({
                    id: cid(),
                    expr: `${startName} <= ${endName}`,
                    type: 'logic',
                    source: 'html',
                    fields: [startName, endName],
                    standardFields: [this.normalizeFieldName(startName), this.normalizeFieldName(endName)],
                    confidence: 0.7
                });
            }
        }

        return constraints;
    }

    extractConstraintsFromJS(jsCode) {
        if (!jsCode || typeof jsCode !== 'string') {
            return [];
        }

        const constraints = [];
        let counter = 0;
        const cid = () => `js_${++counter}`;

        try {
            // 匹配常见的验证模式
            const patterns = [
                // 匹配正则表达式验证
                {
                    regex: /(\w+)\s*[\.\[][^]*?match\s*\(\s*\/([^\/]+)\/\s*\)/g,
                    handler: (match, fieldName, pattern) => {
                        constraints.push({
                            id: cid(),
                            expr: `${fieldName}.match(/${pattern}/)`,
                            type: 'pattern',
                            source: 'js',
                            field: fieldName,
                            confidence: 0.9
                        });
                    }
                },
                // 匹配长度检查
                {
                    regex: /(\w+)\.length\s*[<>]=?\s*(\d+)/g,
                    handler: (match, fieldName, length) => {
                        if (match.includes('>=')) {
                            constraints.push({
                                id: cid(),
                                expr: `${fieldName}.length >= ${length}`,
                                type: 'length',
                                source: 'js',
                                field: fieldName,
                                confidence: 0.9
                            });
                        } else if (match.includes('<=')) {
                            constraints.push({
                                id: cid(),
                                expr: `${fieldName}.length <= ${length}`,
                                type: 'length',
                                source: 'js',
                                field: fieldName,
                                confidence: 0.9
                            });
                        }
                    }
                },
                // 匹配数值范围检查
                {
                    regex: /(\w+)\s*[<>]=?\s*([0-9\.]+)/g,
                    handler: (match, fieldName, value) => {
                        if (!fieldName.includes('.') && fieldName !== 'if' && fieldName !== 'for' && fieldName !== 'while') {
                            constraints.push({
                                id: cid(),
                                expr: `${fieldName} ${match.match(/[<>]=?/)[0]} ${value}`,
                                type: 'range',
                                source: 'js',
                                field: fieldName,
                                confidence: 0.85
                            });
                        }
                    }
                },
                // 匹配必填检查
                {
                    regex: /(\w+)\s*&&\s*\1\s*!==?\s*["']{2}|(\w+)\s*&&\s*\1\s*!==?\s*["']{2}/g,
                    handler: (match, fieldName1, fieldName2) => {
                        const fieldName = fieldName1 || fieldName2;
                        constraints.push({
                            id: cid(),
                            expr: `${fieldName} != ""`,
                            type: 'required',
                            source: 'js',
                            field: fieldName,
                            confidence: 0.9
                        });
                    }
                },
                // 匹配枚举检查
                {
                    regex: /(\w+)\s*(?:==|===)\s*['"]([^'"]+)['"]|['"]([^'"]+)['"]\s*(?:==|===)\s*(\w+)/g,
                    handler: (match, fieldName1, value1, value2, fieldName2) => {
                        const fieldName = fieldName1 || fieldName2;
                        const value = value1 || value2;
                        if (fieldName && value) {
                            constraints.push({
                                id: cid(),
                                expr: `${fieldName} == "${value}"`,
                                type: 'enum',
                                source: 'js',
                                field: fieldName,
                                confidence: 0.8
                            });
                        }
                    }
                }
            ];

            // 应用所有模式
            patterns.forEach(({ regex, handler }) => {
                let match;
                while ((match = regex.exec(jsCode)) !== null) {
                    try {
                        handler(...match);
                    } catch (e) {
                        // 忽略处理错误
                    }
                }
            });

            // 基于字段名称的启发式约束提取
            const fieldNames = [];
            const fieldRegex = /\b([a-zA-Z_][a-zA-Z0-9_]*)\b/g;
            let fieldMatch;
            while ((fieldMatch = fieldRegex.exec(jsCode)) !== null) {
                const fieldName = fieldMatch[1];
                if (!fieldNames.includes(fieldName) &&
                    !['if', 'for', 'while', 'function', 'var', 'let', 'const', 'return', 'else', 'true', 'false'].includes(fieldName)) {
                    fieldNames.push(fieldName);
                }
            }

            // 为识别出的字段应用语义约束
            fieldNames.forEach(fieldName => {
                const standardName = this.normalizeFieldName(fieldName);
                if (standardName) {
                    const FORMAT_MAP = {
                        email: 'EMAIL_REGEX',
                        phone: 'PHONE_REGEX',
                        url: 'URL_REGEX',
                        username: 'USERNAME_REGEX',
                        password: 'PASSWORD_REGEX',
                        zipcode: 'ZIPCODE_REGEX',
                        idcard: 'IDCARD_REGEX',
                        date: 'DATE_REGEX',
                        datetime: 'DATETIME_REGEX',
                        ipv4: 'IP_REGEX',
                        ipv6: 'IPV6_REGEX',
                        color: 'HEX_COLOR_REGEX',
                        float: 'FLOAT_REGEX',
                        int: 'INT_REGEX',
                        boolean: 'BOOLEAN_REGEX'
                    };

                    if (FORMAT_MAP[standardName]) {
                        constraints.push({
                            id: cid(),
                            expr: `${fieldName}.match(${FORMAT_MAP[standardName]})`,
                            type: 'format',
                            source: 'js',
                            field: fieldName,
                            standardField: standardName,
                            confidence: 0.8
                        });
                    } else if (standardName === 'password') {
                        constraints.push({
                            id: cid(),
                            expr: `${fieldName}.length >= 8`,
                            type: 'length',
                            source: 'js',
                            field: fieldName,
                            standardField: standardName,
                            confidence: 0.85
                        });
                    }
                }
            });

        } catch (error) {
            console.error('Error extracting constraints from JS:', error);
        }

        return constraints;
    }
    
    extractConstraintsFromSQL(sql) { }
    extractConstraintsFromLogs(logs) { }

    // 主动学习入口
    generateValidationTests() { 
        // 获取所有约束
        const allConstraints = this.getAllConstraints();
        
        // 根据约束生成测试用例
        const testCases = [];
        
        // 为每个约束生成正向和负向测试用例
        for (const constraint of allConstraints) {
            // 生成符合约束的测试用例（正向测试）
            const positiveTest = this.generatePositiveTestCase(constraint);
            if (positiveTest) {
                testCases.push({
                    type: 'positive',
                    constraintId: constraint.id,
                    testCase: positiveTest,
                    expected: 'pass'
                });
            }
            
            // 生成违反约束的测试用例（负向测试）
            const negativeTest = this.generateNegativeTestCase(constraint);
            if (negativeTest) {
                testCases.push({
                    type: 'negative',
                    constraintId: constraint.id,
                    testCase: negativeTest,
                    expected: 'fail'
                });
            }
        }
        
        return testCases;
    }
    
    getAllConstraints() {
        // 这里应该返回所有已知的约束
        // 在实际实现中，这可能需要从图结构中收集所有约束
        const constraints = [];
        
        // 示例实现，实际应该从this.graph或this.constraints中获取
        for (const [field, fieldData] of this.graph.entries()) {
            if (fieldData.constraints) {
                constraints.push(...fieldData.constraints);
            }
        }
        
        return constraints;
    }
    
    generatePositiveTestCase(constraint) {
        // 根据约束类型生成符合约束的测试数据
        switch (constraint.type) {
            case 'required':
                // 必填字段，生成非空值
                return this.generateRequiredValue(constraint.field);
                
            case 'length':
                // 长度约束，生成符合长度要求的值
                return this.generateLengthValue(constraint.expr, constraint.field);
                
            case 'range':
                // 范围约束，生成在范围内的值
                return this.generateRangeValue(constraint.expr, constraint.field);
                
            case 'pattern':
                // 模式约束，生成匹配正则表达式的值
                return this.generatePatternValue(constraint.expr, constraint.field);
                
            case 'format':
                // 格式约束，生成符合格式的值
                return this.generateFormatValue(constraint.standardField, constraint.field);
                
            case 'enum':
                // 枚举约束，从枚举值中选择
                return this.generateEnumValue(constraint.expr, constraint.field);
                
            default:
                // 默认情况下，生成一个通用的符合约束的值
                return this.generateGenericValue(constraint);
        }
    }
    
    generateNegativeTestCase(constraint) {
        // 根据约束类型生成违反约束的测试数据
        switch (constraint.type) {
            case 'required':
                // 必填字段，生成空值
                return { [constraint.field]: '' };
                
            case 'length':
                // 长度约束，生成不符合长度要求的值
                return this.generateInvalidLengthValue(constraint.expr, constraint.field);
                
            case 'range':
                // 范围约束，生成超出范围的值
                return this.generateInvalidRangeValue(constraint.expr, constraint.field);
                
            case 'pattern':
                // 模式约束，生成不匹配正则表达式的值
                return this.generateInvalidPatternValue(constraint.expr, constraint.field);
                
            case 'format':
                // 格式约束，生成不符合格式的值
                return this.generateInvalidFormatValue(constraint.standardField, constraint.field);
                
            case 'enum':
                // 枚举约束，生成不在枚举值中的值
                return this.generateInvalidEnumValue(constraint.expr, constraint.field);
                
            default:
                // 默认情况下，生成一个通用的违反约束的值
                return this.generateInvalidGenericValue(constraint);
        }
    }
    
    generateRequiredValue(field) {
        // 为必填字段生成非空值
        const standardField = this.normalizeFieldName(field);
        
        // 根据字段类型生成合适的值
        switch (standardField) {
            case 'username':
                return { [field]: 'testuser' };
            case 'password':
                return { [field]: 'password123' };
            case 'email':
                return { [field]: 'test@example.com' };
            case 'phone':
                return { [field]: '13800138000' };
            default:
                return { [field]: 'test_value' };
        }
    }
    
    generateLengthValue(expr, field) {
        // 解析长度约束表达式并生成符合要求的值
        const minLengthMatch = expr.match(/(\w+)\.length >= (\d+)/);
        const maxLengthMatch = expr.match(/(\w+)\.length <= (\d+)/);
        
        let minLength = 0;
        let maxLength = 100; // 默认最大长度
        
        if (minLengthMatch) {
            minLength = parseInt(minLengthMatch[2]);
        }
        
        if (maxLengthMatch) {
            maxLength = parseInt(maxLengthMatch[2]);
        }
        
        // 生成符合长度要求的值
        const length = Math.floor((minLength + maxLength) / 2) || minLength || maxLength;
        const value = 'a'.repeat(length);
        
        return { [field]: value };
    }
    
    generateRangeValue(expr, field) {
        // 解析范围约束表达式并生成符合要求的值
        const minMatch = expr.match(/(\w+) >= ([0-9.]+)/);
        const maxMatch = expr.match(/(\w+) <= ([0-9.]+)/);
        
        let minValue = null;
        let maxValue = null;
        
        if (minMatch) {
            minValue = parseFloat(minMatch[2]);
        }
        
        if (maxMatch) {
            maxValue = parseFloat(maxMatch[2]);
        }
        
        // 生成符合范围要求的值
        let value;
        if (minValue !== null && maxValue !== null) {
            value = (minValue + maxValue) / 2;
        } else if (minValue !== null) {
            value = minValue + 1;
        } else if (maxValue !== null) {
            value = maxValue - 1;
        } else {
            value = 0;
        }
        
        return { [field]: value.toString() };
    }
    
    generatePatternValue(expr, field) {
        // 解析模式约束表达式并生成匹配的值
        const patternMatch = expr.match(/(\w+)\.match\(([^)]+)\)/);
        if (!patternMatch) return null;
        
        // 简化处理，实际应用中可能需要更复杂的逻辑来生成匹配正则表达式的值
        const standardField = this.normalizeFieldName(field);
        
        switch (standardField) {
            case 'email':
                return { [field]: 'test@example.com' };
            case 'phone':
                return { [field]: '13800138000' };
            default:
                // 通用处理，生成简单字符串
                return { [field]: 'test' };
        }
    }
    
    generateFormatValue(standardField, field) {
        // 根据标准字段格式生成符合要求的值
        switch (standardField) {
            case 'email':
                return { [field]: 'test@example.com' };
            case 'phone':
                return { [field]: '13800138000' };
            case 'username':
                return { [field]: 'testuser' };
            case 'password':
                return { [field]: 'password123' };
            case 'date':
                return { [field]: '2023-01-01' };
            default:
                return { [field]: 'test' };
        }
    }
    
    generateEnumValue(expr, field) {
        // 解析枚举约束表达式并生成枚举中的值
        const enumMatch = expr.match(/\[([^\]]+)\]/);
        if (!enumMatch) return null;
        
        const enumValues = enumMatch[1].split(',').map(v => v.trim().replace(/['"]/g, ''));
        if (enumValues.length === 0) return null;
        
        // 返回第一个枚举值
        return { [field]: enumValues[0] };
    }
    
    generateInvalidLengthValue(expr, field) {
        // 生成不符合长度要求的值
        const minLengthMatch = expr.match(/(\w+)\.length >= (\d+)/);
        const maxLengthMatch = expr.match(/(\w+)\.length <= (\d+)/);
        
        // 生成违反长度约束的值
        if (minLengthMatch) {
            // 如果有最小长度要求，生成更短的值
            const minLength = parseInt(minLengthMatch[2]);
            const value = 'a'.repeat(Math.max(0, minLength - 1));
            return { [field]: value };
        } else if (maxLengthMatch) {
            // 如果有最大长度要求，生成更长的值
            const maxLength = parseInt(maxLengthMatch[2]);
            const value = 'a'.repeat(maxLength + 1);
            return { [field]: value };
        }
        
        return { [field]: '' };
    }
    
    generateInvalidRangeValue(expr, field) {
        // 生成不符合范围要求的值
        const minMatch = expr.match(/(\w+) >= ([0-9.]+)/);
        const maxMatch = expr.match(/(\w+) <= ([0-9.]+)/);
        
        if (minMatch) {
            // 如果有最小值要求，生成更小的值
            const minValue = parseFloat(minMatch[2]);
            const value = minValue - 1;
            return { [field]: value.toString() };
        } else if (maxMatch) {
            // 如果有最大值要求，生成更大的值
            const maxValue = parseFloat(maxMatch[2]);
            const value = maxValue + 1;
            return { [field]: value.toString() };
        }
        
        return { [field]: '-1' };
    }
    
    generateInvalidPatternValue(expr, field) {
        // 生成不匹配模式的值
        return { [field]: 'invalid_value' };
    }
    
    generateInvalidFormatValue(standardField, field) {
        // 生成不符合格式的值
        switch (standardField) {
            case 'email':
                return { [field]: 'invalid_email' };
            case 'phone':
                return { [field]: 'invalid_phone' };
            default:
                return { [field]: 'invalid_format' };
        }
    }
    
    generateInvalidEnumValue(expr, field) {
        // 生成不在枚举中的值
        return { [field]: 'invalid_enum_value' };
    }
    
    generateGenericValue(constraint) {
        // 生成通用的符合约束的值
        return { [constraint.field]: 'test' };
    }
    
    generateInvalidGenericValue(constraint) {
        // 生成通用的违反约束的值
        return { [constraint.field]: 'invalid' };
    }
    
    validateConstraint(constraint, testCase, response) { }
    
    // FERG 构建与更新
    buildGraph() { 
        // 构建字段约束图
        // 遍历所有提取到的约束，建立字段之间的关系图
        for (const [field, constraints] of this.constraints.entries()) {
            if (!this.graph.has(field)) {
                this.graph.set(field, {
                    constraints: [],
                    edges: new Map() // 存储与其他字段的关系
                });
            }
            
            // 添加约束到图节点
            const node = this.graph.get(field);
            node.constraints = constraints;
            
            // 基于共现统计建立边
            if (this.fieldStats.has(field)) {
                const cooccurrences = this.fieldStats.get(field);
                for (const [relatedField, count] of cooccurrences.entries()) {
                    if (relatedField !== field) {
                        // 计算边的权重（基于共现频率）
                        const weight = count / this.getTotalOccurrences(field);
                        if (!node.edges.has(relatedField)) {
                            node.edges.set(relatedField, { weight, support: count });
                        }
                    }
                }
            }
        }
        
        // 基于约束逻辑关系建立边（例如字段间的依赖关系）
        for (const [field, node] of this.graph.entries()) {
            for (const constraint of node.constraints) {
                // 如果约束涉及多个字段，则建立它们之间的边
                if (constraint.fields) {
                    for (const relatedField of constraint.fields) {
                        if (relatedField !== field && this.graph.has(relatedField)) {
                            if (!node.edges.has(relatedField)) {
                                node.edges.set(relatedField, { weight: constraint.confidence, support: 1 });
                            } else {
                                // 更新边的权重
                                const edge = node.edges.get(relatedField);
                                edge.weight = Math.max(edge.weight, constraint.confidence);
                                edge.support += 1;
                            }
                        }
                    }
                }
            }
        }
        
        return this.graph;
    }
    
    updateConstraintConfidence(constraintId, passed) { 
        // 更新约束的置信度
        for (const [field, node] of this.graph.entries()) {
            for (const constraint of node.constraints) {
                if (constraint.id === constraintId) {
                    // 根据测试结果更新置信度
                    if (passed) {
                        // 测试通过，增加置信度
                        constraint.confidence = Math.min(1.0, constraint.confidence + 0.1);
                    } else {
                        // 测试失败，降低置信度
                        constraint.confidence = Math.max(0.0, constraint.confidence - 0.2);
                    }
                    return true;
                }
            }
        }
        return false;
    }

    // 优先级排序
    getPrioritizedConstraints() { 
        // 收集所有约束
        const allConstraints = [];
        
        for (const [field, node] of this.graph.entries()) {
            for (const constraint of node.constraints) {
                allConstraints.push({
                    ...constraint,
                    field: field,
                    // 计算优先级分数
                    priority: this.calculatePriority(constraint, node)
                });
            }
        }
        
        // 根据优先级排序
        return allConstraints.sort((a, b) => b.priority - a.priority);
    }
    
    calculatePriority(constraint, node) {
        // 计算约束的优先级分数
        // 基于置信度、边的权重和影响范围
        
        let priority = constraint.confidence; // 基础分数是置信度
        
        // 考虑边的权重（关联字段的重要性）
        let totalEdgeWeight = 0;
        let edgeCount = 0;
        for (const [relatedField, edge] of node.edges.entries()) {
            totalEdgeWeight += edge.weight;
            edgeCount++;
        }
        
        if (edgeCount > 0) {
            const avgEdgeWeight = totalEdgeWeight / edgeCount;
            priority += avgEdgeWeight * 0.3; // 边权重占30%的权重
        }
        
        // 考虑约束类型（某些类型可能更重要）
        switch (constraint.type) {
            case 'required':
                priority += 0.1;
                break;
            case 'format':
                priority += 0.05;
                break;
            default:
                break;
        }
        
        return Math.min(1.0, priority); // 确保不超过1.0
    }

    // 输出
    exportFERG() { 
        // 导出FERG图结构
        const exportedGraph = {};
        
        for (const [field, node] of this.graph.entries()) {
            exportedGraph[field] = {
                constraints: node.constraints.map(constraint => ({
                    id: constraint.id,
                    expr: constraint.expr,
                    type: constraint.type,
                    source: constraint.source,
                    field: constraint.field,
                    standardField: constraint.standardField,
                    confidence: constraint.confidence,
                    ...(constraint.fields ? { fields: constraint.fields } : {})
                })),
                edges: Array.from(node.edges.entries()).map(([targetField, edge]) => ({
                    target: targetField,
                    weight: edge.weight,
                    support: edge.support
                }))
            };
        }
        
        return {
            graph: exportedGraph,
            timestamp: new Date().toISOString(),
            summary: {
                totalFields: this.graph.size,
                totalConstraints: this.getTotalConstraints(),
                totalEdges: this.getTotalEdges()
            }
        };
    }
    
    // 辅助方法
    getTotalOccurrences(field) {
        if (this.fieldStats.has(field)) {
            let total = 0;
            for (const count of this.fieldStats.get(field).values()) {
                total += count;
            }
            return total;
        }
        return 0;
    }
    
    getTotalConstraints() {
        let total = 0;
        for (const [field, node] of this.graph.entries()) {
            total += node.constraints.length;
        }
        return total;
    }
    
    getTotalEdges() {
        let total = 0;
        for (const [field, node] of this.graph.entries()) {
            total += node.edges.size;
        }
        return total;
    }
    
    // 集成webform-testing技术的方法
    integrateWithWebFormTesting(formElement) {
        // 从webform-testing中获取技术，生成测试用例
        // 这里我们将实现一个结合FERG和webform-testing的方法
        
        // 1. 提取表单约束
        const html = formElement.outerHTML;
        const constraints = this.extractConstraintsFromHTML(html);
        
        // 2. 生成测试用例
        const testCases = this.generateValidationTests();
        
        // 3. 返回可用于webform-testing的结构
        return {
            constraints: constraints,
            testCases: testCases
        };
    }
    
    // 生成webform-testing兼容的值
    generateWebFormTestValues(formElement) {
        // 提取表单约束
        const html = formElement.outerHTML;
        const constraints = this.extractConstraintsFromHTML(html);
        
        // 构建字段到约束的映射
        const fieldConstraints = {};
        constraints.forEach(constraint => {
            if (constraint.field) {
                if (!fieldConstraints[constraint.field]) {
                    fieldConstraints[constraint.field] = [];
                }
                fieldConstraints[constraint.field].push(constraint);
            }
        });
        
        // 为每个字段生成通过和失败的值
        const values = {};
        
        for (const [field, constraints] of Object.entries(fieldConstraints)) {
            values[field] = {
                passing: this.generateRequiredValue(field), // 生成通过的值
                failing: [] // 生成失败的值
            };
            
            // 为每个约束生成失败的测试用例
            for (const constraint of constraints) {
                const failingValue = this.generateNegativeTestCase(constraint);
                if (failingValue) {
                    values[field].failing.push(failingValue[field]);
                }
            }
        }
        
        return values;
    }
}

// 导出FERGModule类
export { FERGModule };