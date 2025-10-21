/**
 * FERG与webform-testing集成模块
 * 该模块将FERG的主动学习和被动学习功能与webform-testing技术结合
 */

import { FERGModule } from './FERG/FERGModule.js';

class FERGWebFormBridge {
    constructor() {
        this.fergModule = new FERGModule();
    }
    
    /**
     * 从HTML表单中提取约束并生成webform-testing兼容的测试值
     * @param {string} formHTML - 表单的HTML代码
     * @returns {Object} - 与webform-testing兼容的测试值对象
     */
    generateTestValuesFromForm(formHTML) {
        // 使用FERG的被动学习功能提取约束
        const constraints = this.fergModule.extractConstraintsFromHTML(formHTML);
        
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
        
        // 为每个字段生成通过和失败的值（模仿webform-testing的输出格式）
        const values = {};
        
        for (const [field, constraints] of Object.entries(fieldConstraints)) {
            // 生成通过测试的值
            const passingValue = this.generatePassingValue(field, constraints);
            
            // 生成失败测试的值
            const failingValues = this.generateFailingValues(field, constraints);
            
            values[field] = {
                passing: passingValue,
                failing: failingValues
            };
        }
        
        return values;
    }
    
    /**
     * 生成通过测试的值
     * @param {string} field - 字段名
     * @param {Array} constraints - 约束列表
     * @returns {*} - 通过测试的值
     */
    generatePassingValue(field, constraints) {
        // 查找required约束
        const requiredConstraint = constraints.find(c => c.type === 'required');
        if (requiredConstraint) {
            // 对于必填字段，生成符合所有约束的值
            return this.fergModule.generateRequiredValue(field)[field];
        }
        
        // 查找format约束
        const formatConstraint = constraints.find(c => c.type === 'format');
        if (formatConstraint) {
            const formatValue = this.fergModule.generateFormatValue(
                formatConstraint.standardField, 
                formatConstraint.field
            );
            return formatValue[formatConstraint.field];
        }
        
        // 查找pattern约束
        const patternConstraint = constraints.find(c => c.type === 'pattern');
        if (patternConstraint) {
            const patternValue = this.fergModule.generatePatternValue(
                patternConstraint.expr, 
                patternConstraint.field
            );
            return patternValue ? patternValue[patternConstraint.field] : 'valid_value';
        }
        
        // 默认返回简单值
        return 'test_value';
    }
    
    /**
     * 生成失败测试的值
     * @param {string} field - 字段名
     * @param {Array} constraints - 约束列表
     * @returns {Array} - 失败测试值的数组
     */
    generateFailingValues(field, constraints) {
        const failingValues = [];
        
        // 为每个约束生成违反该约束的值
        for (const constraint of constraints) {
            try {
                const invalidValue = this.fergModule.generateNegativeTestCase(constraint);
                if (invalidValue && invalidValue[field]) {
                    failingValues.push(invalidValue[field]);
                }
            } catch (error) {
                console.error(`生成字段 ${field} 的失败测试值时出错:`, error);
            }
        }
        
        // 如果没有生成失败值，则添加一些通用的失败值
        if (failingValues.length === 0) {
            failingValues.push('', 'invalid_value', '测试失败值');
        }
        
        return failingValues;
    }
    
    /**
     * 从JavaScript代码中提取约束
     * @param {string} jsCode - JavaScript代码
     * @returns {Array} - 提取的约束列表
     */
    extractConstraintsFromJS(jsCode) {
        return this.fergModule.extractConstraintsFromJS(jsCode);
    }
    
    /**
     * 生成完整的测试用例
     * @param {string} formHTML - 表单HTML
     * @returns {Object} - 包含约束和测试用例的对象
     */
    generateFullTestSuite(formHTML) {
        const constraints = this.fergModule.extractConstraintsFromHTML(formHTML);
        const testCases = this.fergModule.generateValidationTests();
        
        return {
            constraints: constraints,
            testCases: testCases
        };
    }
}

// 导出模块
export { FERGWebFormBridge };