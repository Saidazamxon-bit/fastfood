<?php
declare(strict_types=1);

namespace App\Core;

/**
 * Tiny rule-based validator.
 * Rules: required, string, int, bool, email, phone, min:N, max:N, in:a,b,c, array, numeric, nullable, date, time, url_or_path
 */
final class Validator
{
    public static function validate(array $data, array $rules): array
    {
        $errors = [];
        $clean = [];
        foreach ($rules as $field => $ruleStr) {
            $rules_ = is_array($ruleStr) ? $ruleStr : explode('|', $ruleStr);
            $present = array_key_exists($field, $data) && $data[$field] !== null && $data[$field] !== '';
            $value = $data[$field] ?? null;
            if (is_string($value)) {
                $value = trim($value);
                $present = $value !== '';
            }
            if (!$present) {
                if (in_array('required', $rules_, true)) {
                    $errors[$field] = 'Majburiy maydon';
                } elseif (array_key_exists($field, $data)) {
                    $clean[$field] = null;
                }
                continue;
            }
            $isNumericRule = in_array('int', $rules_, true) || in_array('numeric', $rules_, true);
            foreach ($rules_ as $rule) {
                [$name, $arg] = array_pad(explode(':', $rule, 2), 2, null);
                $err = null;
                switch ($name) {
                    case 'string':
                        if (!is_string($value) && !is_numeric($value)) $err = 'Matn bo\'lishi kerak';
                        else $value = (string)$value;
                        break;
                    case 'int':
                        if (filter_var($value, FILTER_VALIDATE_INT) === false) $err = 'Butun son bo\'lishi kerak';
                        else $value = (int)$value;
                        break;
                    case 'numeric':
                        if (!is_numeric($value)) $err = 'Son bo\'lishi kerak';
                        else $value = (float)$value;
                        break;
                    case 'bool':
                        $b = filter_var($value, FILTER_VALIDATE_BOOL, FILTER_NULL_ON_FAILURE);
                        if ($b === null) $err = 'true/false bo\'lishi kerak';
                        else $value = $b;
                        break;
                    case 'email':
                        if (!filter_var($value, FILTER_VALIDATE_EMAIL)) $err = 'Email noto\'g\'ri';
                        break;
                    case 'phone':
                        $norm = self::normalizePhone((string)$value);
                        if ($norm === null) $err = 'Telefon raqam noto\'g\'ri (+998 XX XXX XX XX)';
                        else $value = $norm;
                        break;
                    case 'min':
                        if ($isNumericRule ? $value < (float)$arg : mb_strlen((string)$value) < (int)$arg)
                            $err = $isNumericRule ? "Kamida $arg" : "Kamida $arg ta belgi";
                        break;
                    case 'max':
                        if ($isNumericRule ? $value > (float)$arg : (is_string($value) && mb_strlen($value) > (int)$arg))
                            $err = $isNumericRule ? "Ko'pi bilan $arg" : "Ko'pi bilan $arg ta belgi";
                        break;
                    case 'in':
                        if (!in_array((string)$value, explode(',', (string)$arg), true)) $err = 'Ruxsat etilmagan qiymat';
                        break;
                    case 'array':
                        if (!is_array($value)) $err = 'Ro\'yxat bo\'lishi kerak';
                        break;
                    case 'date':
                        if (!preg_match('/^\d{4}-\d{2}-\d{2}( \d{2}:\d{2}(:\d{2})?)?$/', (string)$value) || strtotime((string)$value) === false)
                            $err = 'Sana noto\'g\'ri';
                        break;
                    case 'time':
                        if (!preg_match('/^([01]\d|2[0-3]):[0-5]\d$/', (string)$value)) $err = 'Vaqt HH:MM formatida';
                        break;
                    case 'url_or_path':
                        $s = (string)$value;
                        if (!preg_match('#^(https://[^\s"\'<>]+|/[A-Za-z0-9_\-./?=&%]*|uploads/[A-Za-z0-9_\-./]+)$#', $s)) $err = 'Havola noto\'g\'ri';
                        break;
                }
                if ($err) {
                    $errors[$field] = $err;
                    break;
                }
            }
            if (!isset($errors[$field])) {
                $clean[$field] = $value;
            }
        }
        if ($errors) {
            throw HttpException::unprocessable('Ma\'lumotlarni tekshiring', $errors);
        }
        return $clean;
    }

    /** Normalizes Uzbek phone numbers to +998XXXXXXXXX */
    public static function normalizePhone(string $phone): ?string
    {
        $digits = preg_replace('/\D+/', '', $phone);
        if (strlen($digits) === 9) {
            $digits = '998' . $digits;
        }
        if (!preg_match('/^998\d{9}$/', $digits)) {
            return null;
        }
        return '+' . $digits;
    }
}
