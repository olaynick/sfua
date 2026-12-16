import os
import pathlib

def collect_files_content(folder_path, output_file="project_content.txt"):
    """
    Собирает содержимое всех текстовых файлов в папке и создает итоговый файл с деревом.
    """
    # Исключаемые расширения (бинарные файлы)
    excluded_extensions = {'.png', '.jpg', '.jpeg', '.gif', '.ico', '.svg', '.exe', '.zip'}
    
    folder_path = os.path.abspath(folder_path)
    
    with open(output_file, 'w', encoding='utf-8') as output:
        all_files = []
        
        # 1. Сбор списка файлов
        for root, dirs, files in os.walk(folder_path):
            # Пропускаем скрытые и системные папки
            dirs[:] = [d for d in dirs if not d.startswith('.') and d not in ['node_modules', '__pycache__']]
            
            for file in files:
                if file.startswith('.') or file == output_file:
                    continue
                
                file_path = os.path.join(root, file)
                file_ext = pathlib.Path(file).suffix.lower()
                
                if file_ext not in excluded_extensions:
                    all_files.append(file_path)

        # 2. Запись содержимого файлов
        for file_path in sorted(all_files):
            try:
                relative_path = os.path.relpath(file_path, folder_path)
                output.write(f"{relative_path}:\n")
                output.write("-" * 50 + "\n")
                
                with open(file_path, 'r', encoding='utf-8', errors='ignore') as f:
                    content = f.read()
                    output.write(content)
                    output.write("\n\n")
            except Exception as e:
                output.write(f"Ошибка чтения {file_path}: {e}\n\n")

        # 3. Генерация дерева проекта
        output.write("=" * 60 + "\n")
        output.write("СТРУКТУРА ПРОЕКТА:\n")
        output.write("=" * 60 + "\n")
        
        generate_tree(folder_path, output, prefix='')

def generate_tree(path, output, prefix=''):
    """Рекурсивная генерация ASCII дерева"""
    if not os.path.exists(path):
        return

    items = os.listdir(path)
    # Фильтрация
    items = [item for item in items if not item.startswith('.') and item not in ['node_modules', '__pycache__', 'project_content.txt']]
    items.sort()

    pointers = ['├── '] * (len(items) - 1) + ['└── ']
    
    for pointer, item in zip(pointers, items):
        full_path = os.path.join(path, item)
        
        if os.path.isdir(full_path):
            output.write(f"{prefix}{pointer}📁 {item}/\n")
            extension = '│   ' if pointer == '├── ' else '    '
            generate_tree(full_path, output, prefix + extension)
        else:
            output.write(f"{prefix}{pointer}📄 {item}\n")

if __name__ == "__main__":
    print("Сборка project_content.txt...")
    collect_files_content(".")
    print("Готово! Файл создан.")
