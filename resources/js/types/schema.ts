export interface ChoiceOption {
    id: string;
    label: string;
    numeric_value: number;
}

export interface MatrixColumn {
    id: string;
    label: string;
    numeric_value: number;
}

export interface MatrixRow {
    id: string;
    label: string;
    variable_code: string;
    dimension_code: string | null;
    is_reversed: boolean;
    weight: number;
}

export interface Dimension {
    code: string;
    name: string;
    description: string;
    aggregation: 'mean' | 'sum';
}

export type LogicOperator =
    | 'eq'
    | 'neq'
    | 'gt'
    | 'gte'
    | 'lt'
    | 'lte'
    | 'in'
    | 'not_in'
    | 'answered'
    | 'empty';

export interface LogicCondition {
    variable_code: string;
    operator: LogicOperator;
    value?: string | number | boolean | string[] | null;
}

export interface LogicRule {
    id: string;
    target_block_id: string;
    action: 'show' | 'hide';
    match: 'all' | 'any';
    conditions: LogicCondition[];
}

export interface VariableDef {
    variable_code: string;
    block_id: string;
    row_id: string | null;
    type: string;
    label: string;
    dimension_code: string | null;
    is_reversed: boolean;
    weight: number;
}

export interface BaseQuestionBlock {
    block_id: string;
    type:
        | 'question_short_text'
        | 'question_long_text'
        | 'question_number'
        | 'question_single_choice'
        | 'question_multi_choice'
        | 'question_likert'
        | 'question_file'
        | 'question_consent'
        | 'question_dropdown'
        | 'question_date'
        | 'question_email'
        | 'question_phone'
        | 'question_boolean'
        | 'question_nps'
        | 'question_rating'
        | 'question_slider'
        | 'question_ranking'
        | 'question_url'
        | 'question_signature'
        | 'hidden_field';
    label: string;
    help_text: string;
    required: boolean;
    clear_value_on_hide: boolean;
    variable_code: string;
    dimension_code: string | null;
    is_reversed: boolean;
    weight: number;
    options?: ChoiceOption[];
    min?: number | null;
    max?: number | null;
    step?: number;
    allowed_mimes?: string[];
    max_size_kb?: number;
    consent_text?: string;
    min_date?: string | null;
    max_date?: string | null;
    include_time?: boolean;
    yes_label?: string;
    no_label?: string;
    min_label?: string;
    max_label?: string;
    url_param?: string;
    default_value?: string;
}

export interface ContentCalloutBlock {
    block_id: string;
    type: 'content_callout';
    tone: 'info' | 'warning' | 'success';
    title: string;
    content: string;
}

export interface MatrixQuestionBlock {
    block_id: string;
    type: 'question_matrix';
    label: string;
    help_text: string;
    required: boolean;
    clear_value_on_hide: boolean;
    columns: MatrixColumn[];
    rows: MatrixRow[];
}

export interface ContentMarkdownBlock {
    block_id: string;
    type: 'content_markdown';
    content: string;
}

export interface PageBreakBlock {
    block_id: string;
    type: 'page_break';
    label: string;
}

export interface GroupBlock {
    block_id: string;
    type: 'group';
    title: string;
    randomize_children: boolean;
    children: SchemaBlock[];
}

export type SchemaBlock =
    | BaseQuestionBlock
    | MatrixQuestionBlock
    | ContentMarkdownBlock
    | ContentCalloutBlock
    | PageBreakBlock
    | GroupBlock;

export interface LocaleTranslation {
    title?: string;
    description?: string;
    blocks?: Record<string, { label?: string; help_text?: string; content?: string; title?: string }>;
    options?: Record<string, string>;
    rows?: Record<string, string>;
    columns?: Record<string, string>;
}

export interface InstrumentSchema {
    schema_version: '1.0';
    meta: Record<string, unknown>;
    dimensions: Dimension[];
    variables: VariableDef[];
    blocks: SchemaBlock[];
    logic: LogicRule[];
    default_locale?: string;
    available_locales?: string[];
    translations?: Record<string, LocaleTranslation>;
    editor_doc?: Record<string, unknown>;
}
